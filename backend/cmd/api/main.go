package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"plantlog/backend/internal/config"
	"plantlog/backend/internal/modules/alamat"
	"plantlog/backend/internal/modules/auth"
	"plantlog/backend/internal/modules/jurnal"
	"plantlog/backend/internal/modules/media"
	"plantlog/backend/internal/modules/notifikasi"
	"plantlog/backend/internal/modules/pembayaran"
	"plantlog/backend/internal/modules/pesanan"
	"plantlog/backend/internal/modules/tanaman"
	"plantlog/backend/internal/modules/toko"
	platformauth "plantlog/backend/internal/platform/auth"
	"plantlog/backend/internal/platform/database"
	"plantlog/backend/internal/platform/httpx"
	"plantlog/backend/internal/platform/logger"
	"plantlog/backend/internal/platform/scheduler"
	"plantlog/backend/internal/platform/supabase"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		slog.Error("failed to load configuration", "error", err)
		os.Exit(1)
	}

	log := logger.New(cfg.LogLevel)
	slog.SetDefault(log)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var dbPool *pgxpool.Pool
	if cfg.DatabaseURL != "" {
		pool, err := database.NewPool(ctx, cfg.DatabaseURL)
		if err != nil {
			log.Error("failed to connect to postgres pool", "error", err)
			os.Exit(1)
		}
		dbPool = pool
		defer dbPool.Close()
		log.Info("connected to PostgreSQL via pgxpool")
	} else {
		log.Warn("DATABASE_URL not set; running auth & alamat via Supabase REST fallback")
	}

	supabaseClient := supabase.New(cfg.SupabaseURL, cfg.SupabaseAPIKey, cfg.SupabaseServiceRoleKey)

	// Wire repositories (direct pgxpool when DATABASE_URL is configured, Supabase REST otherwise)
	var authRepo auth.Repository
	var alamatRepo alamat.Repository
	if dbPool != nil {
		authRepo = auth.NewPGXRepository(dbPool)
		alamatRepo = alamat.NewPGXRepository(dbPool)
	} else {
		authRepo = auth.NewSupabaseRepository(supabaseClient)
		alamatRepo = alamat.NewSupabaseRepository(supabaseClient)
	}

	verifier := auth.NewSupabaseTokenVerifier(auth.VerifierConfig{
		SupabaseURL: cfg.SupabaseURL,
		JWKSURL:     cfg.SupabaseJWKSURL,
		JWTSecret:   cfg.SupabaseJWTSecret,
	})
	authModule := auth.NewModule(verifier, authRepo)
	alamatModule := alamat.NewModule(alamatRepo)
	mediaModule := media.NewModule(supabaseClient, cfg.SupabaseBucket, cfg.SupabaseBucket, cfg.SupabaseJournalBucket)
	tanamanHandler := tanaman.NewHandler(supabaseClient, verifier)
	tanamanRoutes := tanamanHandler.Routes()

	// Wiring modul transaksi sesuai arsitektur modular monolith:
	// pembayaran <- pesanan (via interface pembayaran.ServiceInterface & pembayaran.OrderStatusUpdater)
	actorResolver := platformauth.NewSupabaseActorResolver(supabaseClient, verifier)
	notifService := notifikasi.NewService(supabaseClient)
	notifHandler := notifikasi.NewHandler(notifService, actorResolver)
	tanamanHandler.SetNotifier(notifService)
	paymentProvider := pembayaran.NewMidtransProvider(cfg.MidtransServerKey, cfg.MidtransIsProduction)
	paymentMod := pembayaran.NewModule(pembayaran.NewSupabaseRepository(supabaseClient), paymentProvider, actorResolver)
	orderMod := pesanan.NewModule(pesanan.NewSupabaseRepository(supabaseClient), paymentMod.Service, actorResolver, cfg.PesananBatasBayarMenit)
	orderMod.Service.SetNotifier(notifService)
	paymentMod.Service.SetOrderUpdater(orderMod.Service)
	jurnalHandler := jurnal.NewHandler(jurnal.NewService(jurnal.NewSupabaseRepository(supabaseClient)), actorResolver)
	tokoHandler := toko.NewHandler(toko.NewService(toko.NewSupabaseRepository(supabaseClient)), actorResolver)

	globalLimiter := httpx.NewRateLimiter(cfg.RateLimitRPS, cfg.RateLimitBurst)
	authLimiter := httpx.NewRateLimiter(cfg.AuthRateLimitRPS, cfg.AuthRateLimitBurst)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		dbStatus := "rest-only"
		if dbPool != nil {
			if err := database.HealthCheck(r.Context(), dbPool); err != nil {
				httpx.WriteError(w, http.StatusServiceUnavailable, "Koneksi database terganggu")
				return
			}
			dbStatus = "connected"
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]string{
			"status":   "ok",
			"database": dbStatus,
		}, nil)
	})

	authModule.RegisterRoutes(mux, authLimiter)
	alamatModule.RegisterRoutes(mux, authModule.Guard)
	mediaModule.RegisterRoutes(mux, authModule.Guard)
	mux.Handle("/api/v1/tanaman", tanamanRoutes)
	mux.Handle("/api/v1/tanaman/", tanamanRoutes)
	paymentMod.Handler.RegisterRoutes(mux)
	orderMod.Handler.RegisterRoutes(mux)
	jurnalHandler.RegisterRoutes(mux)
	tokoHandler.RegisterRoutes(mux)
	notifHandler.RegisterRoutes(mux)

	scheduler.Start(ctx, "release-expired-pesanan", 1*time.Minute, orderMod.Service.ReleaseExpiredOrders)

	handler := httpx.Chain(
		mux,
		httpx.Recover(log),
		httpx.RequestID(),
		httpx.RequestLogger(log),
		httpx.CORS(cfg.CORSAllowedOrigins),
		globalLimiter.Middleware(),
	)

	server := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		log.Info("PlantLog API listening", "addr", server.Addr)
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
	}()

	select {
	case <-ctx.Done():
		log.Info("shutting down PlantLog API gracefully")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdownCtx); err != nil {
			log.Error("graceful shutdown error", "error", err)
		}
	case err := <-errCh:
		log.Error("server error", "error", err)
		os.Exit(1)
	}
}

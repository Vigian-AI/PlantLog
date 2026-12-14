package main

import (
	"context"
	"log"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	"plantlog/backend/internal/config"
	"plantlog/backend/internal/modules/jurnal"
	"plantlog/backend/internal/modules/pembayaran"
	"plantlog/backend/internal/modules/pesanan"
	"plantlog/backend/internal/modules/tanaman"
	"plantlog/backend/internal/modules/toko"
	"plantlog/backend/internal/platform/auth"
	"plantlog/backend/internal/platform/scheduler"
	"plantlog/backend/internal/platform/supabase"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	client := supabase.New(cfg.SupabaseURL, cfg.SupabaseAPIKey, cfg.SupabaseServiceRoleKey)
	actorResolver := auth.NewSupabaseActorResolver(client)

	// Wiring modul sesuai arsitektur modular monolith:
	// pembayaran <- pesanan (via interface pembayaran.ServiceInterface & pembayaran.OrderStatusUpdater)
	tanamanHandler := tanaman.NewHandler(client)
	paymentProvider := pembayaran.NewMidtransProvider(cfg.MidtransServerKey, cfg.MidtransIsProduction)
	paymentMod := pembayaran.NewModule(pembayaran.NewSupabaseRepository(client), paymentProvider, actorResolver)
	orderMod := pesanan.NewModule(pesanan.NewSupabaseRepository(client), paymentMod.Service, actorResolver, cfg.PesananBatasBayarMenit)
	paymentMod.Service.SetOrderUpdater(orderMod.Service)
	jurnalHandler := jurnal.NewHandler(jurnal.NewService(jurnal.NewSupabaseRepository(client)), actorResolver)
	tokoHandler := toko.NewHandler(toko.NewService(toko.NewSupabaseRepository(client)), actorResolver)

	mux := http.NewServeMux()
	tanamanHandler.RegisterRoutes(mux)
	paymentMod.Handler.RegisterRoutes(mux)
	orderMod.Handler.RegisterRoutes(mux)
	jurnalHandler.RegisterRoutes(mux)
	tokoHandler.RegisterRoutes(mux)

	scheduler.Start(ctx, "release-expired-pesanan", 1*time.Minute, orderMod.Service.ReleaseExpiredOrders)

	server := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           withCORS(mux),
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdownCtx)
	}()

	log.Printf("PlantLog API listening on :%s", cfg.Port)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

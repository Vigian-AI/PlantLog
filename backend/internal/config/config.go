package config

import (
	"bufio"
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

type Config struct {
	Port                   string
	LogLevel               string
	DatabaseURL            string
	SupabaseURL            string
	SupabaseAPIKey         string
	SupabaseServiceRoleKey string
	SupabaseJWKSURL        string
	SupabaseJWTSecret      string
	SupabaseBucket         string
	SupabaseJournalBucket  string
	CORSAllowedOrigins     []string
	RateLimitRPS           float64
	RateLimitBurst         int
	AuthRateLimitRPS       float64
	AuthRateLimitBurst     int
	PaymentProvider        string
	MidtransServerKey      string
	MidtransIsProduction   bool
	PesananBatasBayarMenit int
}

func Load() (Config, error) {
	loadEnvFile()

	serviceRoleKey := strings.TrimSpace(os.Getenv("SUPABASE_SERVICE_ROLE_KEY"))
	secretKey := strings.TrimSpace(os.Getenv("SUPABASE_SECRET_KEY"))
	// Prefer SUPABASE_SERVICE_ROLE_KEY for apikey so apikey and Authorization Bearer stay paired
	// cleanly with Supabase PostgREST/Auth/Storage; fall back to SUPABASE_SECRET_KEY if unset.
	apiKey := serviceRoleKey
	if apiKey == "" {
		apiKey = secretKey
	}
	if serviceRoleKey == "" {
		serviceRoleKey = secretKey
	}

	supabaseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("SUPABASE_URL")), "/")
	jwksURL := strings.TrimSpace(os.Getenv("SUPABASE_JWKS_URL"))
	if jwksURL == "" && supabaseURL != "" {
		jwksURL = supabaseURL + "/auth/v1/.well-known/jwks.json"
	}

	batasBayar := 30
	if raw := strings.TrimSpace(os.Getenv("PESANAN_BATAS_BAYAR_MENIT")); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed > 0 {
			batasBayar = parsed
		}
	}

	cfg := Config{
		Port:                   valueOr(os.Getenv("PORT"), "8080"),
		LogLevel:               valueOr(os.Getenv("LOG_LEVEL"), "info"),
		DatabaseURL:            strings.TrimSpace(os.Getenv("DATABASE_URL")),
		SupabaseURL:            supabaseURL,
		SupabaseAPIKey:         apiKey,
		SupabaseServiceRoleKey: serviceRoleKey,
		SupabaseJWKSURL:        jwksURL,
		SupabaseJWTSecret:      strings.TrimSpace(os.Getenv("SUPABASE_JWT_SECRET")),
		SupabaseBucket:         valueOr(os.Getenv("SUPABASE_BUCKET"), "foto-tanaman"),
		SupabaseJournalBucket:  valueOr(os.Getenv("SUPABASE_JOURNAL_BUCKET"), "foto-jurnal"),
		CORSAllowedOrigins:     parseCSV(valueOr(os.Getenv("CORS_ALLOWED_ORIGINS"), "*")),
		RateLimitRPS:           parseFloatOr(os.Getenv("RATE_LIMIT_RPS"), 20),
		RateLimitBurst:         parseIntOr(os.Getenv("RATE_LIMIT_BURST"), 40),
		AuthRateLimitRPS:       parseFloatOr(os.Getenv("AUTH_RATE_LIMIT_RPS"), 5),
		AuthRateLimitBurst:     parseIntOr(os.Getenv("AUTH_RATE_LIMIT_BURST"), 10),
		PaymentProvider:        valueOr(os.Getenv("PAYMENT_PROVIDER"), "midtrans"),
		MidtransServerKey:      strings.TrimSpace(os.Getenv("MIDTRANS_SERVER_KEY")),
		MidtransIsProduction:   strings.EqualFold(strings.TrimSpace(os.Getenv("MIDTRANS_IS_PRODUCTION")), "true"),
		PesananBatasBayarMenit: batasBayar,
	}
	if cfg.SupabaseURL == "" {
		return Config{}, errors.New("SUPABASE_URL is required")
	}
	if cfg.SupabaseAPIKey == "" || cfg.SupabaseServiceRoleKey == "" {
		return Config{}, errors.New("SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) and SUPABASE_SERVICE_ROLE_KEY are required")
	}
	return cfg, nil
}

func loadEnvFile() {
	dir, err := os.Getwd()
	if err != nil {
		return
	}

	for range 5 {
		path := filepath.Join(dir, ".env")
		file, err := os.Open(path)
		if err == nil {
			scanner := bufio.NewScanner(file)
			for scanner.Scan() {
				line := strings.TrimSpace(scanner.Text())
				if line == "" || strings.HasPrefix(line, "#") {
					continue
				}
				name, value, ok := strings.Cut(line, "=")
				if !ok {
					continue
				}
				name = strings.TrimSpace(name)
				if name == "" {
					continue
				}
				value = strings.TrimSpace(value)
				if len(value) >= 2 && value[0] == '"' && value[len(value)-1] == '"' {
					if unquoted, err := strconv.Unquote(value); err == nil {
						value = unquoted
					}
				} else if len(value) >= 2 && value[0] == '\'' && value[len(value)-1] == '\'' {
					value = value[1 : len(value)-1]
				}
				if _, exists := os.LookupEnv(name); !exists {
					_ = os.Setenv(name, value)
				}
			}
			_ = file.Close()
			return
		}

		parent := filepath.Dir(dir)
		if parent == dir {
			return
		}
		dir = parent
	}
}

func valueOr(value, fallback string) string {
	trimmed := strings.TrimSpace(value)
	if trimmed == "" {
		return fallback
	}
	return trimmed
}

func parseCSV(raw string) []string {
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if trimmed := strings.TrimSpace(p); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	if len(out) == 0 {
		return []string{"*"}
	}
	return out
}

func parseIntOr(raw string, fallback int) int {
	v, err := strconv.Atoi(strings.TrimSpace(raw))
	if err != nil || v <= 0 {
		return fallback
	}
	return v
}

func parseFloatOr(raw string, fallback float64) float64 {
	v, err := strconv.ParseFloat(strings.TrimSpace(raw), 64)
	if err != nil || v <= 0 {
		return fallback
	}
	return v
}

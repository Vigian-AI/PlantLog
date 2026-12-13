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
	SupabaseURL            string
	SupabaseAPIKey         string
	SupabaseServiceRoleKey string
	PaymentProvider        string
	MidtransServerKey      string
	MidtransIsProduction   bool
	PesananBatasBayarMenit int
}

func Load() (Config, error) {
	loadEnvFile()

	apiKey := os.Getenv("SUPABASE_SECRET_KEY")
	if apiKey == "" {
		apiKey = os.Getenv("SUPABASE_SERVICE_ROLE_KEY")
	}

	batasBayar := 30
	if raw := strings.TrimSpace(os.Getenv("PESANAN_BATAS_BAYAR_MENIT")); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed > 0 {
			batasBayar = parsed
		}
	}

	cfg := Config{
		Port:                   valueOr(os.Getenv("PORT"), "8080"),
		SupabaseURL:            strings.TrimRight(os.Getenv("SUPABASE_URL"), "/"),
		SupabaseAPIKey:         apiKey,
		SupabaseServiceRoleKey: os.Getenv("SUPABASE_SERVICE_ROLE_KEY"),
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
	if value == "" {
		return fallback
	}
	return value
}

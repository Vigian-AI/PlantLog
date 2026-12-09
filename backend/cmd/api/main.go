package main

import (
	"log"
	"net/http"
	"time"

	"plantlog/backend/internal/config"
	"plantlog/backend/internal/modules/tanaman"
	"plantlog/backend/internal/platform/supabase"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	client := supabase.New(cfg.SupabaseURL, cfg.SupabaseAPIKey, cfg.SupabaseServiceRoleKey)
	handler := tanaman.NewHandler(client)
	server := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           handler.Routes(),
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("PlantLog API listening on :%s", cfg.Port)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}

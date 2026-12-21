package notifikasi

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/url"
	"strings"

	"plantlog/backend/internal/platform/supabase"
)

type Service struct {
	client *supabase.Client
}

func NewService(client *supabase.Client) *Service {
	return &Service{client: client}
}

func (s *Service) List(ctx context.Context, userID string) ([]Notification, error) {
	query := url.Values{
		"select":  {"id,user_id,kategori,judul,pesan,referensi_id,route,dibaca,created_at"},
		"user_id": {"eq." + userID},
		"order":   {"created_at.desc"},
		"limit":   {"50"},
	}
	body, _, err := s.client.Get(ctx, "notifikasi", query, "")
	if err != nil {
		return nil, err
	}
	var rows []Notification
	if err := json.Unmarshal(body, &rows); err != nil {
		return nil, err
	}
	if rows == nil {
		rows = []Notification{}
	}
	return rows, nil
}

// Notify inserts a real notification row into public.notifikasi.
// Errors are logged and swallowed so notifications never break primary transactions.
func (s *Service) Notify(ctx context.Context, userID, kategori, judul, pesan, referensiID, route string) {
	userID = strings.TrimSpace(userID)
	judul = strings.TrimSpace(judul)
	pesan = strings.TrimSpace(pesan)
	if userID == "" || judul == "" || pesan == "" {
		return
	}
	switch kategori {
	case "transaksi", "restock", "info":
	default:
		kategori = "info"
	}
	if len([]rune(judul)) > 150 {
		judul = string([]rune(judul)[:150])
	}

	payload := map[string]any{
		"user_id":  userID,
		"kategori": kategori,
		"judul":    judul,
		"pesan":    pesan,
	}
	if strings.TrimSpace(referensiID) != "" {
		payload["referensi_id"] = strings.TrimSpace(referensiID)
	}
	if strings.TrimSpace(route) != "" {
		payload["route"] = strings.TrimSpace(route)
	}

	encoded, err := json.Marshal(payload)
	if err != nil {
		slog.Warn("notifikasi encode failed", "error", err)
		return
	}
	if _, err := s.client.Write(ctx, http.MethodPost, "notifikasi", nil, encoded, "return=minimal"); err != nil {
		slog.Warn("notifikasi insert failed", "user_id", userID, "error", err)
	}
}

func (s *Service) MarkRead(ctx context.Context, userID, id string) error {
	encoded, err := json.Marshal(map[string]bool{"dibaca": true})
	if err != nil {
		return err
	}
	query := url.Values{
		"id":      {"eq." + id},
		"user_id": {"eq." + userID},
	}
	_, err = s.client.Write(ctx, http.MethodPatch, "notifikasi", query, encoded, "return=minimal")
	return err
}

func (s *Service) MarkAllRead(ctx context.Context, userID string) error {
	encoded, err := json.Marshal(map[string]bool{"dibaca": true})
	if err != nil {
		return err
	}
	query := url.Values{
		"user_id": {"eq." + userID},
		"dibaca":  {"eq.false"},
	}
	_, err = s.client.Write(ctx, http.MethodPatch, "notifikasi", query, encoded, "return=minimal")
	return err
}

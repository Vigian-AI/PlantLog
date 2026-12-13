package pembayaran

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"time"

	"plantlog/backend/internal/platform/supabase"
)

var ErrNotFound = errors.New("pembayaran tidak ditemukan")

type Repository interface {
	Create(ctx context.Context, payment Payment) (Payment, error)
	FindByReferensi(ctx context.Context, referensi string) (Payment, error)
	FindByOrderID(ctx context.Context, orderID string) (Payment, error)
	UpdateWebhookResult(ctx context.Context, id, status, metode string, payload json.RawMessage, paidAt *time.Time) (Payment, error)
}

type SupabaseRepository struct {
	client *supabase.Client
}

func NewSupabaseRepository(client *supabase.Client) *SupabaseRepository {
	return &SupabaseRepository{client: client}
}

func (r *SupabaseRepository) Create(ctx context.Context, payment Payment) (Payment, error) {
	encoded, err := json.Marshal(payment)
	if err != nil {
		return Payment{}, err
	}
	body, err := r.client.Write(ctx, http.MethodPost, "pembayaran", nil, encoded, "return=representation")
	if err != nil {
		return Payment{}, err
	}
	var rows []Payment
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return Payment{}, errors.New("respons pembuatan pembayaran tidak valid")
	}
	return rows[0], nil
}

func (r *SupabaseRepository) FindByReferensi(ctx context.Context, referensi string) (Payment, error) {
	query := url.Values{
		"select":    {"id,pesanan_id,gateway,referensi,metode,status,jumlah,payment_url,dibayar_pada,created_at"},
		"referensi": {"eq." + referensi},
		"limit":     {"1"},
	}
	return r.findOne(ctx, query)
}

func (r *SupabaseRepository) FindByOrderID(ctx context.Context, orderID string) (Payment, error) {
	query := url.Values{
		"select":     {"id,pesanan_id,gateway,referensi,metode,status,jumlah,payment_url,dibayar_pada,created_at"},
		"pesanan_id": {"eq." + orderID},
		"order":      {"created_at.desc"},
		"limit":      {"1"},
	}
	return r.findOne(ctx, query)
}

func (r *SupabaseRepository) findOne(ctx context.Context, query url.Values) (Payment, error) {
	body, _, err := r.client.Get(ctx, "pembayaran", query, "")
	if err != nil {
		return Payment{}, err
	}
	var rows []Payment
	if err := json.Unmarshal(body, &rows); err != nil {
		return Payment{}, err
	}
	if len(rows) == 0 {
		return Payment{}, ErrNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) UpdateWebhookResult(
	ctx context.Context,
	id, status, metode string,
	payload json.RawMessage,
	paidAt *time.Time,
) (Payment, error) {
	update := map[string]any{
		"status":  status,
		"metode":  metode,
		"payload": payload,
	}
	if paidAt != nil {
		update["dibayar_pada"] = paidAt
	}
	encoded, err := json.Marshal(update)
	if err != nil {
		return Payment{}, err
	}
	query := url.Values{"id": {"eq." + id}}
	body, err := r.client.Write(ctx, http.MethodPatch, "pembayaran", query, encoded, "return=representation")
	if err != nil {
		return Payment{}, err
	}
	var rows []Payment
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return Payment{}, ErrNotFound
	}
	return rows[0], nil
}

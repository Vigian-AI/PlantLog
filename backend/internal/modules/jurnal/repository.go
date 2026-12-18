package jurnal

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"time"

	"plantlog/backend/internal/platform/supabase"
)

var ErrNotFound = errors.New("catatan jurnal tidak ditemukan")

type Repository interface {
	List(ctx context.Context, tanamanID, aktivitas string) ([]Entry, error)
	FindByID(ctx context.Context, id string) (Entry, error)
	Create(ctx context.Context, entry Entry) (Entry, error)
	Update(ctx context.Context, id string, fields map[string]any) (Entry, error)
	Delete(ctx context.Context, id string) error
	IsPlantOwnedBy(ctx context.Context, tanamanID, penjualID string) (bool, error)
	UpdatePlantPhoto(ctx context.Context, tanamanID, penjualID, fotoURL string) error
}

type SupabaseRepository struct {
	client *supabase.Client
}

func NewSupabaseRepository(client *supabase.Client) *SupabaseRepository {
	return &SupabaseRepository{client: client}
}

const entrySelect = "id,tanaman_id,nama_tanaman,penulis_id,judul,catatan,aktivitas,foto_url,dicatat_pada,created_at,updated_at"

func (r *SupabaseRepository) List(ctx context.Context, tanamanID, aktivitas string) ([]Entry, error) {
	query := url.Values{
		"select": {entrySelect},
		"order":  {"dicatat_pada.desc"},
		"limit":  {"100"},
	}
	if tanamanID != "" {
		query.Set("tanaman_id", "eq."+tanamanID)
	}
	if aktivitas != "" {
		query.Set("aktivitas", "eq."+aktivitas)
	}
	body, _, err := r.client.Get(ctx, "jurnal_tanaman", query, "")
	if err != nil {
		return nil, err
	}
	var entries []Entry
	if err := json.Unmarshal(body, &entries); err != nil {
		return nil, err
	}
	return entries, nil
}

func (r *SupabaseRepository) FindByID(ctx context.Context, id string) (Entry, error) {
	query := url.Values{
		"select": {entrySelect},
		"id":     {"eq." + id},
		"limit":  {"1"},
	}
	body, _, err := r.client.Get(ctx, "jurnal_tanaman", query, "")
	if err != nil {
		return Entry{}, err
	}
	var rows []Entry
	if err := json.Unmarshal(body, &rows); err != nil {
		return Entry{}, err
	}
	if len(rows) == 0 {
		return Entry{}, ErrNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) Create(ctx context.Context, entry Entry) (Entry, error) {
	payload := map[string]any{
		"penulis_id":   entry.PenulisID,
		"judul":        entry.Judul,
		"catatan":      entry.Catatan,
		"aktivitas":    entry.Aktivitas,
		"dicatat_pada": entry.DicatatPada,
	}
	if entry.TanamanID != "" {
		payload["tanaman_id"] = entry.TanamanID
	}
	if entry.NamaTanaman != "" {
		payload["nama_tanaman"] = entry.NamaTanaman
	}
	if entry.FotoURL != "" {
		payload["foto_url"] = entry.FotoURL
	}

	encoded, err := json.Marshal(payload)
	if err != nil {
		return Entry{}, err
	}
	body, err := r.client.Write(ctx, http.MethodPost, "jurnal_tanaman", nil, encoded, "return=representation")
	if err != nil {
		return Entry{}, err
	}
	var rows []Entry
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return Entry{}, errors.New("gagal menyimpan catatan jurnal")
	}
	return rows[0], nil
}

func (r *SupabaseRepository) Update(ctx context.Context, id string, fields map[string]any) (Entry, error) {
	fields["updated_at"] = time.Now().UTC()
	encoded, err := json.Marshal(fields)
	if err != nil {
		return Entry{}, err
	}
	query := url.Values{"id": {"eq." + id}}
	body, err := r.client.Write(ctx, http.MethodPatch, "jurnal_tanaman", query, encoded, "return=representation")
	if err != nil {
		return Entry{}, err
	}
	var rows []Entry
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return Entry{}, ErrNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) Delete(ctx context.Context, id string) error {
	query := url.Values{"id": {"eq." + id}}
	_, err := r.client.Write(ctx, http.MethodDelete, "jurnal_tanaman", query, nil, "return=minimal")
	return err
}

func (r *SupabaseRepository) IsPlantOwnedBy(ctx context.Context, tanamanID, penjualID string) (bool, error) {
	query := url.Values{
		"select": {"penjual_id"},
		"id":     {"eq." + tanamanID},
		"limit":  {"1"},
	}
	body, _, err := r.client.Get(ctx, "tanaman", query, "")
	if err != nil {
		return false, err
	}
	var rows []struct {
		PenjualID string `json:"penjual_id"`
	}
	if err := json.Unmarshal(body, &rows); err != nil {
		return false, err
	}
	if len(rows) == 0 {
		return false, nil
	}
	return rows[0].PenjualID == penjualID, nil
}

func (r *SupabaseRepository) UpdatePlantPhoto(ctx context.Context, tanamanID, penjualID, fotoURL string) error {
	encoded, err := json.Marshal(map[string]any{
		"foto_tanaman": fotoURL,
		"updated_at":   time.Now().UTC(),
	})
	if err != nil {
		return err
	}
	query := url.Values{"id": {"eq." + tanamanID}}
	if penjualID != "" {
		query.Set("penjual_id", "eq."+penjualID)
	}
	_, err = r.client.Write(ctx, http.MethodPatch, "tanaman", query, encoded, "return=minimal")
	return err
}

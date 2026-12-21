package toko

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"time"

	"plantlog/backend/internal/platform/supabase"
)

var ErrNotFound = errors.New("profil toko belum diatur")

type Repository interface {
	GetPrimary(ctx context.Context) (Profile, error)
	GetByOwner(ctx context.Context, ownerID string) (Profile, error)
	ListPublic(ctx context.Context, search string) ([]Profile, error)
	Upsert(ctx context.Context, profile Profile) (Profile, error)
	PromoteUserToSeller(ctx context.Context, userID string) error
}

type SupabaseRepository struct {
	client *supabase.Client
}

func NewSupabaseRepository(client *supabase.Client) *SupabaseRepository {
	return &SupabaseRepository{client: client}
}

const profileSelect = "id,pemilik_id,nama_toko,alamat_toko,no_hp,jam_buka,rekening_bank,qris_info,aktif_ambil_sendiri,catatan_pickup,kurir_aktif,packing_aktif,estimasi_proses,updated_at"

func (r *SupabaseRepository) GetPrimary(ctx context.Context) (Profile, error) {
	query := url.Values{
		"select": {profileSelect},
		"order":  {"updated_at.desc"},
		"limit":  {"1"},
	}
	body, _, err := r.client.Get(ctx, "toko_profil", query, "")
	if err != nil {
		return Profile{}, err
	}
	var rows []Profile
	if err := json.Unmarshal(body, &rows); err != nil {
		return Profile{}, err
	}
	if len(rows) == 0 {
		return Profile{}, ErrNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) GetByOwner(ctx context.Context, ownerID string) (Profile, error) {
	query := url.Values{
		"select":     {profileSelect},
		"pemilik_id": {"eq." + ownerID},
		"limit":      {"1"},
	}
	body, _, err := r.client.Get(ctx, "toko_profil", query, "")
	if err != nil {
		return Profile{}, err
	}
	var rows []Profile
	if err := json.Unmarshal(body, &rows); err != nil {
		return Profile{}, err
	}
	if len(rows) == 0 {
		return Profile{}, ErrNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) ListPublic(ctx context.Context, search string) ([]Profile, error) {
	query := url.Values{
		"select": {profileSelect},
		"order":  {"updated_at.desc"},
		"limit":  {"30"},
	}
	if search != "" {
		query.Set("or", "(nama_toko.ilike.*"+search+"*,alamat_toko.ilike.*"+search+"*)")
	}
	body, _, err := r.client.Get(ctx, "toko_profil", query, "")
	if err != nil {
		return nil, err
	}
	var rows []Profile
	if err := json.Unmarshal(body, &rows); err != nil {
		return nil, err
	}
	return rows, nil
}

func (r *SupabaseRepository) PromoteUserToSeller(ctx context.Context, userID string) error {
	payload, err := json.Marshal(map[string]string{"peran": "penjual"})
	if err != nil {
		return err
	}
	query := url.Values{"id": {"eq." + userID}}
	_, err = r.client.Write(ctx, http.MethodPatch, "profiles", query, payload, "return=minimal")
	return err
}

func (r *SupabaseRepository) Upsert(ctx context.Context, profile Profile) (Profile, error) {
	kurir := profile.KurirAktif
	if len(kurir) == 0 {
		kurir = []string{"jne", "sicepat", "jnt"}
	}
	packing := profile.PackingAktif
	if len(packing) == 0 {
		packing = []string{"standar", "kardus", "kayu"}
	}
	estimasi := profile.EstimasiProses
	if estimasi == "" {
		estimasi = "1-2 hari kerja"
	}
	payload := map[string]any{
		"pemilik_id":          profile.PemilikID,
		"nama_toko":           profile.NamaToko,
		"alamat_toko":         profile.AlamatToko,
		"no_hp":               profile.NoHP,
		"jam_buka":            profile.JamBuka,
		"rekening_bank":       profile.RekeningBank,
		"qris_info":           profile.QRISInfo,
		"aktif_ambil_sendiri": profile.AktifAmbilSendiri,
		"catatan_pickup":      profile.CatatanPickup,
		"kurir_aktif":         kurir,
		"packing_aktif":       packing,
		"estimasi_proses":     estimasi,
		"updated_at":          time.Now().UTC(),
	}
	encoded, err := json.Marshal(payload)
	if err != nil {
		return Profile{}, err
	}
	query := url.Values{"on_conflict": {"pemilik_id"}}
	body, err := r.client.Write(ctx, http.MethodPost, "toko_profil", query, encoded, "resolution=merge-duplicates,return=representation")
	if err != nil {
		return Profile{}, err
	}
	var rows []Profile
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return Profile{}, errors.New("gagal menyimpan profil toko")
	}
	return rows[0], nil
}

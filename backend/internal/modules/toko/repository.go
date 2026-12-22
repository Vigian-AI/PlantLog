package toko

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"strconv"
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
	ListPayouts(ctx context.Context, ownerID string) ([]PayoutEntry, error)
	GetSettledRevenue(ctx context.Context, ownerID string) (float64, error)
	CreatePayout(ctx context.Context, ownerID string, amount float64, target string) (PayoutEntry, error)
}

type SupabaseRepository struct {
	client *supabase.Client
}

func NewSupabaseRepository(client *supabase.Client) *SupabaseRepository {
	return &SupabaseRepository{client: client}
}

const profileSelect = "id,pemilik_id,nama_toko,foto_toko,alamat_toko,no_hp,jam_buka,rekening_bank,qris_info,aktif_ambil_sendiri,catatan_pickup,kurir_aktif,packing_aktif,estimasi_proses,updated_at"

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
	profile := rows[0]
	if profile.PemilikID != "" {
		if addr, ok := r.findStoreOriginAddress(ctx, profile.PemilikID); ok {
			profile.AlamatToko = addr
		}
	}
	return profile, nil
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
	profile := rows[0]
	if addr, ok := r.findStoreOriginAddress(ctx, ownerID); ok {
		profile.AlamatToko = addr
	}
	return profile, nil
}

func (r *SupabaseRepository) findStoreOriginAddress(ctx context.Context, ownerID string) (string, bool) {
	query := url.Values{
		"select":  {"alamat_lengkap,kota,provinsi,kode_pos"},
		"user_id": {"eq." + ownerID},
		"is_toko": {"eq.true"},
		"order":   {"updated_at.desc"},
		"limit":   {"1"},
	}
	body, _, err := r.client.Get(ctx, "alamat", query, "")
	if err != nil {
		return "", false
	}
	var rows []struct {
		AlamatLengkap string  `json:"alamat_lengkap"`
		Kota          string  `json:"kota"`
		Provinsi      string  `json:"provinsi"`
		KodePos       *string `json:"kode_pos"`
	}
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return "", false
	}
	row := rows[0]
	parts := make([]string, 0, 4)
	for _, p := range []string{row.AlamatLengkap, row.Kota, row.Provinsi} {
		if p != "" {
			parts = append(parts, p)
		}
	}
	if row.KodePos != nil && *row.KodePos != "" {
		parts = append(parts, *row.KodePos)
	}
	if len(parts) == 0 {
		return "", false
	}
	joined := parts[0]
	for _, p := range parts[1:] {
		joined += ", " + p
	}
	return joined, true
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
		"foto_toko":           profile.FotoToko,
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

func (r *SupabaseRepository) ListPayouts(ctx context.Context, ownerID string) ([]PayoutEntry, error) {
	query := url.Values{
		"select":     {"id,pemilik_id,jumlah,tujuan_rekening,created_at"},
		"pemilik_id": {"eq." + ownerID},
		"order":      {"created_at.desc"},
	}
	body, _, err := r.client.Get(ctx, "penarikan_toko", query, "")
	if err != nil {
		return nil, err
	}
	var rows []PayoutEntry
	if err := json.Unmarshal(body, &rows); err != nil {
		return nil, err
	}
	return rows, nil
}

func (r *SupabaseRepository) GetSettledRevenue(ctx context.Context, ownerID string) (float64, error) {
	const pageSize = 1000
	var sum float64
	for offset := 0; ; offset += pageSize {
		query := url.Values{
			"select":     {"total,fee_platform"},
			"penjual_id": {"eq." + ownerID},
			"status":     {"eq.selesai"},
			"limit":      {strconv.Itoa(pageSize)},
			"offset":     {strconv.Itoa(offset)},
		}
		body, _, err := r.client.Get(ctx, "pesanan", query, "")
		if err != nil {
			return 0, err
		}
		var rows []struct {
			Total       float64 `json:"total"`
			FeePlatform float64 `json:"fee_platform"`
		}
		if err := json.Unmarshal(body, &rows); err != nil {
			return 0, err
		}
		for _, row := range rows {
			sum += row.Total - row.FeePlatform
		}
		if len(rows) < pageSize {
			break
		}
	}
	return sum, nil
}

func (r *SupabaseRepository) CreatePayout(ctx context.Context, ownerID string, amount float64, target string) (PayoutEntry, error) {
	encoded, err := json.Marshal(map[string]any{
		"pemilik_id":      ownerID,
		"jumlah":          amount,
		"tujuan_rekening": target,
	})
	if err != nil {
		return PayoutEntry{}, err
	}
	body, err := r.client.Write(ctx, http.MethodPost, "penarikan_toko", nil, encoded, "return=representation")
	if err != nil {
		return PayoutEntry{}, err
	}
	var rows []PayoutEntry
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return PayoutEntry{}, errors.New("gagal menyimpan penarikan dana")
	}
	return rows[0], nil
}

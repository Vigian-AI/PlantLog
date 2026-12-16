package alamat

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"plantlog/backend/internal/platform/database"
	"plantlog/backend/internal/platform/supabase"
)

const alamatSelect = "id,user_id,label,penerima,no_hp,alamat_lengkap,kecamatan,kota,provinsi,kode_pos,area_id,latitude,longitude,is_toko,created_at,updated_at"

// Repository defines persistence operations for public.alamat.
// Every user-scoped query explicitly filters by userID because direct pgx connections bypass RLS.
type Repository interface {
	ListByUser(ctx context.Context, userID string, onlyToko *bool) ([]Alamat, error)
	GetByID(ctx context.Context, id, userID string) (Alamat, error)
	GetStoreAddress(ctx context.Context) (Alamat, error)
	Create(ctx context.Context, userID string, input AlamatInput) (Alamat, error)
	Update(ctx context.Context, id, userID string, input AlamatInput) (Alamat, error)
	Delete(ctx context.Context, id, userID string) error
}

// PGXRepository persists alamat records directly in PostgreSQL using pgxpool.
type PGXRepository struct {
	pool *pgxpool.Pool
}

func NewPGXRepository(pool *pgxpool.Pool) *PGXRepository {
	return &PGXRepository{pool: pool}
}

func (r *PGXRepository) ListByUser(ctx context.Context, userID string, onlyToko *bool) ([]Alamat, error) {
	query := `SELECT id, user_id, label, penerima, no_hp, alamat_lengkap, kecamatan, kota, provinsi,
	                 kode_pos, area_id, latitude, longitude, is_toko, created_at, updated_at
	          FROM public.alamat
	          WHERE user_id = $1`
	args := []any{userID}
	if onlyToko != nil {
		query += ` AND is_toko = $2`
		args = append(args, *onlyToko)
	}
	query += ` ORDER BY is_toko DESC, created_at DESC`

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("list alamat: %w", err)
	}
	defer rows.Close()

	result := make([]Alamat, 0)
	for rows.Next() {
		a, err := scanAlamat(rows)
		if err != nil {
			return nil, err
		}
		result = append(result, a)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate alamat rows: %w", err)
	}
	return result, nil
}

func (r *PGXRepository) GetByID(ctx context.Context, id, userID string) (Alamat, error) {
	row := r.pool.QueryRow(ctx,
		`SELECT id, user_id, label, penerima, no_hp, alamat_lengkap, kecamatan, kota, provinsi,
		        kode_pos, area_id, latitude, longitude, is_toko, created_at, updated_at
		 FROM public.alamat
		 WHERE id = $1 AND user_id = $2`,
		id, userID,
	)
	a, err := scanAlamat(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return Alamat{}, ErrNotFound
	}
	if err != nil {
		return Alamat{}, fmt.Errorf("get alamat by id: %w", err)
	}
	return a, nil
}

func (r *PGXRepository) GetStoreAddress(ctx context.Context) (Alamat, error) {
	row := r.pool.QueryRow(ctx,
		`SELECT id, user_id, label, penerima, no_hp, alamat_lengkap, kecamatan, kota, provinsi,
		        kode_pos, area_id, latitude, longitude, is_toko, created_at, updated_at
		 FROM public.alamat
		 WHERE is_toko = true
		 ORDER BY updated_at DESC
		 LIMIT 1`)
	a, err := scanAlamat(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return Alamat{}, ErrNotFound
	}
	if err != nil {
		return Alamat{}, fmt.Errorf("get store alamat: %w", err)
	}
	return a, nil
}

func (r *PGXRepository) Create(ctx context.Context, userID string, input AlamatInput) (Alamat, error) {
	var created Alamat
	err := database.WithTx(ctx, r.pool, func(tx pgx.Tx) error {
		if input.IsToko {
			if _, err := tx.Exec(ctx,
				`UPDATE public.alamat SET is_toko = false WHERE user_id = $1 AND is_toko = true`,
				userID,
			); err != nil {
				return fmt.Errorf("unset existing store address: %w", err)
			}
		}

		row := tx.QueryRow(ctx,
			`INSERT INTO public.alamat
			   (user_id, label, penerima, no_hp, alamat_lengkap, kecamatan, kota, provinsi, kode_pos, area_id, latitude, longitude, is_toko)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
			 RETURNING id, user_id, label, penerima, no_hp, alamat_lengkap, kecamatan, kota, provinsi,
			           kode_pos, area_id, latitude, longitude, is_toko, created_at, updated_at`,
			userID, input.Label, input.Penerima, input.NoHP, input.AlamatLengkap, input.Kecamatan,
			input.Kota, input.Provinsi, input.KodePos, input.AreaID, input.Latitude, input.Longitude, input.IsToko,
		)
		var scanErr error
		created, scanErr = scanAlamat(row)
		return scanErr
	})
	if err != nil {
		return Alamat{}, err
	}
	return created, nil
}

func (r *PGXRepository) Update(ctx context.Context, id, userID string, input AlamatInput) (Alamat, error) {
	var updated Alamat
	err := database.WithTx(ctx, r.pool, func(tx pgx.Tx) error {
		if input.IsToko {
			if _, err := tx.Exec(ctx,
				`UPDATE public.alamat SET is_toko = false WHERE user_id = $1 AND is_toko = true AND id <> $2`,
				userID, id,
			); err != nil {
				return fmt.Errorf("unset existing store address: %w", err)
			}
		}

		row := tx.QueryRow(ctx,
			`UPDATE public.alamat
			 SET label = $3, penerima = $4, no_hp = $5, alamat_lengkap = $6,
			     kecamatan = $7, kota = $8, provinsi = $9, kode_pos = $10, area_id = $11,
			     latitude = $12, longitude = $13, is_toko = $14
			 WHERE id = $1 AND user_id = $2
			 RETURNING id, user_id, label, penerima, no_hp, alamat_lengkap, kecamatan, kota, provinsi,
			           kode_pos, area_id, latitude, longitude, is_toko, created_at, updated_at`,
			id, userID, input.Label, input.Penerima, input.NoHP, input.AlamatLengkap, input.Kecamatan,
			input.Kota, input.Provinsi, input.KodePos, input.AreaID, input.Latitude, input.Longitude, input.IsToko,
		)
		var scanErr error
		updated, scanErr = scanAlamat(row)
		if errors.Is(scanErr, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return scanErr
	})
	if err != nil {
		return Alamat{}, err
	}
	return updated, nil
}

func (r *PGXRepository) Delete(ctx context.Context, id, userID string) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM public.alamat WHERE id = $1 AND user_id = $2`, id, userID)
	if err != nil {
		return fmt.Errorf("delete alamat: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

type rowScanner interface {
	Scan(dest ...any) error
}

func scanAlamat(row rowScanner) (Alamat, error) {
	var a Alamat
	err := row.Scan(
		&a.ID, &a.UserID, &a.Label, &a.Penerima, &a.NoHP, &a.AlamatLengkap,
		&a.Kecamatan, &a.Kota, &a.Provinsi, &a.KodePos, &a.AreaID, &a.Latitude, &a.Longitude,
		&a.IsToko, &a.CreatedAt, &a.UpdatedAt,
	)
	return a, err
}

// SupabaseRepository persists alamat records through Supabase PostgREST when DATABASE_URL is unset.
type SupabaseRepository struct {
	client *supabase.Client
}

func NewSupabaseRepository(client *supabase.Client) *SupabaseRepository {
	return &SupabaseRepository{client: client}
}

func (r *SupabaseRepository) ListByUser(ctx context.Context, userID string, onlyToko *bool) ([]Alamat, error) {
	query := url.Values{
		"select":  {alamatSelect},
		"user_id": {"eq." + userID},
		"order":   {"is_toko.desc,created_at.desc"},
	}
	if onlyToko != nil {
		if *onlyToko {
			query.Set("is_toko", "eq.true")
		} else {
			query.Set("is_toko", "eq.false")
		}
	}
	body, _, err := r.client.Get(ctx, "alamat", query, "")
	if err != nil {
		return nil, fmt.Errorf("supabase list alamat: %w", err)
	}
	var rows []Alamat
	if err := json.Unmarshal(body, &rows); err != nil {
		return nil, fmt.Errorf("decode supabase alamat list: %w", err)
	}
	return rows, nil
}

func (r *SupabaseRepository) GetByID(ctx context.Context, id, userID string) (Alamat, error) {
	query := url.Values{
		"select":  {alamatSelect},
		"id":      {"eq." + id},
		"user_id": {"eq." + userID},
		"limit":   {"1"},
	}
	body, _, err := r.client.Get(ctx, "alamat", query, "")
	if err != nil {
		return Alamat{}, fmt.Errorf("supabase get alamat: %w", err)
	}
	var rows []Alamat
	if err := json.Unmarshal(body, &rows); err != nil {
		return Alamat{}, fmt.Errorf("decode supabase alamat: %w", err)
	}
	if len(rows) == 0 {
		return Alamat{}, ErrNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) GetStoreAddress(ctx context.Context) (Alamat, error) {
	query := url.Values{
		"select":  {alamatSelect},
		"is_toko": {"eq.true"},
		"order":   {"updated_at.desc"},
		"limit":   {"1"},
	}
	body, _, err := r.client.Get(ctx, "alamat", query, "")
	if err != nil {
		return Alamat{}, fmt.Errorf("supabase get store alamat: %w", err)
	}
	var rows []Alamat
	if err := json.Unmarshal(body, &rows); err != nil {
		return Alamat{}, fmt.Errorf("decode supabase store alamat: %w", err)
	}
	if len(rows) == 0 {
		return Alamat{}, ErrNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) unsetStoreAddress(ctx context.Context, userID, excludeID string) error {
	payload, _ := json.Marshal(map[string]bool{"is_toko": false})
	query := url.Values{
		"user_id": {"eq." + userID},
		"is_toko": {"eq.true"},
	}
	if excludeID != "" {
		query.Set("id", "neq."+excludeID)
	}
	_, err := r.client.Write(ctx, http.MethodPatch, "alamat", query, payload, "return=minimal")
	return err
}

func (r *SupabaseRepository) Create(ctx context.Context, userID string, input AlamatInput) (Alamat, error) {
	if input.IsToko {
		if err := r.unsetStoreAddress(ctx, userID, ""); err != nil {
			return Alamat{}, fmt.Errorf("unset store alamat: %w", err)
		}
	}
	payload, err := json.Marshal(map[string]any{
		"user_id":        userID,
		"label":          input.Label,
		"penerima":       input.Penerima,
		"no_hp":          input.NoHP,
		"alamat_lengkap": input.AlamatLengkap,
		"kecamatan":      input.Kecamatan,
		"kota":           input.Kota,
		"provinsi":       input.Provinsi,
		"kode_pos":       input.KodePos,
		"area_id":        input.AreaID,
		"latitude":       input.Latitude,
		"longitude":      input.Longitude,
		"is_toko":        input.IsToko,
	})
	if err != nil {
		return Alamat{}, err
	}
	body, err := r.client.Write(ctx, http.MethodPost, "alamat", url.Values{"select": {alamatSelect}}, payload, "return=representation")
	if err != nil {
		return Alamat{}, fmt.Errorf("supabase create alamat: %w", err)
	}
	var rows []Alamat
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return Alamat{}, fmt.Errorf("decode supabase created alamat")
	}
	return rows[0], nil
}

func (r *SupabaseRepository) Update(ctx context.Context, id, userID string, input AlamatInput) (Alamat, error) {
	if input.IsToko {
		if err := r.unsetStoreAddress(ctx, userID, id); err != nil {
			return Alamat{}, fmt.Errorf("unset store alamat: %w", err)
		}
	}
	payload, err := json.Marshal(map[string]any{
		"label":          input.Label,
		"penerima":       input.Penerima,
		"no_hp":          input.NoHP,
		"alamat_lengkap": input.AlamatLengkap,
		"kecamatan":      input.Kecamatan,
		"kota":           input.Kota,
		"provinsi":       input.Provinsi,
		"kode_pos":       input.KodePos,
		"area_id":        input.AreaID,
		"latitude":       input.Latitude,
		"longitude":      input.Longitude,
		"is_toko":        input.IsToko,
	})
	if err != nil {
		return Alamat{}, err
	}
	query := url.Values{
		"id":      {"eq." + id},
		"user_id": {"eq." + userID},
		"select":  {alamatSelect},
	}
	body, err := r.client.Write(ctx, http.MethodPatch, "alamat", query, payload, "return=representation")
	if err != nil {
		return Alamat{}, fmt.Errorf("supabase update alamat: %w", err)
	}
	var rows []Alamat
	if err := json.Unmarshal(body, &rows); err != nil {
		return Alamat{}, fmt.Errorf("decode supabase updated alamat: %w", err)
	}
	if len(rows) == 0 {
		return Alamat{}, ErrNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) Delete(ctx context.Context, id, userID string) error {
	query := url.Values{
		"id":      {"eq." + id},
		"user_id": {"eq." + userID},
		"select":  {"id"},
	}
	body, err := r.client.Write(ctx, http.MethodDelete, "alamat", query, nil, "return=representation")
	if err != nil {
		return fmt.Errorf("supabase delete alamat: %w", err)
	}
	var rows []map[string]any
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return ErrNotFound
	}
	return nil
}

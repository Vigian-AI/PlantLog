package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"plantlog/backend/internal/platform/supabase"
)

const profileSelect = "id,nama,no_hp,foto_profil,peran,created_at"

// Repository defines persistence operations for user profiles.
type Repository interface {
	GetByID(ctx context.Context, userID string) (Profile, error)
	Update(ctx context.Context, userID string, input UpdateProfileInput) (Profile, error)
}

// PGXRepository accesses public.profiles directly through pgxpool.
type PGXRepository struct {
	pool *pgxpool.Pool
}

func NewPGXRepository(pool *pgxpool.Pool) *PGXRepository {
	return &PGXRepository{pool: pool}
}

func (r *PGXRepository) GetByID(ctx context.Context, userID string) (Profile, error) {
	var p Profile
	err := r.pool.QueryRow(
		ctx,
		`SELECT id, nama, no_hp, foto_profil, peran, created_at FROM public.profiles WHERE id = $1`,
		userID,
	).Scan(&p.ID, &p.Nama, &p.NoHP, &p.FotoProfil, &p.Peran, &p.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Profile{}, ErrProfileNotFound
	}
	if err != nil {
		return Profile{}, fmt.Errorf("query profile by id: %w", err)
	}
	return p, nil
}

func (r *PGXRepository) Update(ctx context.Context, userID string, input UpdateProfileInput) (Profile, error) {
	var p Profile
	err := r.pool.QueryRow(
		ctx,
		`UPDATE public.profiles
		 SET nama = $2, no_hp = $3, foto_profil = COALESCE($4, foto_profil)
		 WHERE id = $1
		 RETURNING id, nama, no_hp, foto_profil, peran, created_at`,
		userID, input.Nama, input.NoHP, input.FotoProfil,
	).Scan(&p.ID, &p.Nama, &p.NoHP, &p.FotoProfil, &p.Peran, &p.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Profile{}, ErrProfileNotFound
	}
	if err != nil {
		return Profile{}, fmt.Errorf("update profile: %w", err)
	}
	return p, nil
}

// SupabaseRepository accesses public.profiles via Supabase PostgREST when DATABASE_URL is not configured.
type SupabaseRepository struct {
	client *supabase.Client
}

func NewSupabaseRepository(client *supabase.Client) *SupabaseRepository {
	return &SupabaseRepository{client: client}
}

func (r *SupabaseRepository) GetByID(ctx context.Context, userID string) (Profile, error) {
	query := url.Values{
		"select": {profileSelect},
		"id":     {"eq." + userID},
		"limit":  {"1"},
	}
	body, _, err := r.client.Get(ctx, "profiles", query, "")
	if err != nil {
		return Profile{}, fmt.Errorf("supabase get profile: %w", err)
	}
	var rows []Profile
	if err := json.Unmarshal(body, &rows); err != nil {
		return Profile{}, fmt.Errorf("decode supabase profile: %w", err)
	}
	if len(rows) == 0 {
		return Profile{}, ErrProfileNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) Update(ctx context.Context, userID string, input UpdateProfileInput) (Profile, error) {
	bodyMap := map[string]any{
		"nama":  input.Nama,
		"no_hp": input.NoHP,
	}
	if input.FotoProfil != nil {
		bodyMap["foto_profil"] = *input.FotoProfil
	}
	payload, err := json.Marshal(bodyMap)
	if err != nil {
		return Profile{}, fmt.Errorf("marshal profile update: %w", err)
	}
	query := url.Values{
		"id":     {"eq." + userID},
		"select": {profileSelect},
	}
	body, err := r.client.Write(ctx, http.MethodPatch, "profiles", query, payload, "return=representation")
	if err != nil {
		return Profile{}, fmt.Errorf("supabase update profile: %w", err)
	}
	var rows []Profile
	if err := json.Unmarshal(body, &rows); err != nil {
		return Profile{}, fmt.Errorf("decode supabase updated profile: %w", err)
	}
	if len(rows) == 0 {
		return Profile{}, ErrProfileNotFound
	}
	return rows[0], nil
}

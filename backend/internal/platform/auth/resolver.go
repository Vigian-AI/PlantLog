package auth

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/url"

	"plantlog/backend/internal/modules/pesanan"
	"plantlog/backend/internal/platform/httpx"
	"plantlog/backend/internal/platform/supabase"
)

// TokenVerifier validates a Bearer JWT locally (e.g. via JWKS) and returns userID and email.
type TokenVerifier interface {
	Verify(ctx context.Context, token string) (userID string, email string, err error)
}

// SupabaseActorResolver verifies Bearer JWT tokens (via local JWKS verifier when provided,
// falling back to Supabase Auth /auth/v1/user) and loads the user's role.
type SupabaseActorResolver struct {
	client   *supabase.Client
	verifier TokenVerifier
}

func NewSupabaseActorResolver(client *supabase.Client, verifiers ...TokenVerifier) *SupabaseActorResolver {
	var v TokenVerifier
	if len(verifiers) > 0 {
		v = verifiers[0]
	}
	return &SupabaseActorResolver{client: client, verifier: v}
}

func (a *SupabaseActorResolver) UserID(r *http.Request) (string, bool) {
	token := httpx.BearerToken(r)
	if token == "" {
		return "", false
	}
	if a.verifier != nil {
		if userID, _, err := a.verifier.Verify(r.Context(), token); err == nil && userID != "" {
			return userID, true
		} else if err != nil {
			slog.Warn("actor resolver local JWT verification failed, trying Supabase fallback", "error", err)
		}
	}
	userID, err := a.client.UserID(r.Context(), token)
	if err != nil || userID == "" {
		if err != nil {
			slog.Warn("actor resolver Supabase UserID failed", "error", err)
		}
		return "", false
	}
	return userID, true
}

func (a *SupabaseActorResolver) ResolveActor(r *http.Request) (pesanan.UserActor, bool) {
	userID, ok := a.UserID(r)
	if !ok {
		return pesanan.UserActor{}, false
	}

	actor := pesanan.UserActor{UserID: userID, Role: "pembeli"}

	query := url.Values{
		"select": {"nama,no_hp,peran"},
		"id":     {"eq." + userID},
		"limit":  {"1"},
	}
	body, _, err := a.client.Get(r.Context(), "profiles", query, "")
	if err == nil {
		var profiles []struct {
			Nama  string `json:"nama"`
			NoHP  string `json:"no_hp"`
			Peran string `json:"peran"`
		}
		if err := json.Unmarshal(body, &profiles); err == nil && len(profiles) > 0 {
			if profiles[0].Peran != "" {
				actor.Role = profiles[0].Peran
			}
			actor.Name = profiles[0].Nama
			actor.Phone = profiles[0].NoHP
		}
	}

	// Ensure users who already have a toko_profil record are recognized as sellers
	// even if profiles.peran was not synced yet.
	if actor.Role != "penjual" {
		storeQuery := url.Values{
			"select":     {"pemilik_id"},
			"pemilik_id": {"eq." + userID},
			"limit":      {"1"},
		}
		if storeBody, _, err := a.client.Get(r.Context(), "toko_profil", storeQuery, ""); err == nil {
			var stores []struct {
				PemilikID string `json:"pemilik_id"`
			}
			if json.Unmarshal(storeBody, &stores) == nil && len(stores) > 0 {
				actor.Role = "penjual"
			}
		}
	}

	return actor, true
}

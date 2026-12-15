package auth

import (
	"encoding/json"
	"net/http"
	"net/url"

	"plantlog/backend/internal/modules/pesanan"
	"plantlog/backend/internal/platform/httpx"
	"plantlog/backend/internal/platform/supabase"
)

// SupabaseActorResolver verifies Bearer JWT tokens via Supabase Auth and loads the user's role.
type SupabaseActorResolver struct {
	client *supabase.Client
}

func NewSupabaseActorResolver(client *supabase.Client) *SupabaseActorResolver {
	return &SupabaseActorResolver{client: client}
}

func (a *SupabaseActorResolver) UserID(r *http.Request) (string, bool) {
	token := httpx.BearerToken(r)
	if token == "" {
		return "", false
	}
	userID, err := a.client.UserID(r.Context(), token)
	if err != nil || userID == "" {
		return "", false
	}
	return userID, true
}

func (a *SupabaseActorResolver) ResolveActor(r *http.Request) (pesanan.UserActor, bool) {
	userID, ok := a.UserID(r)
	if !ok {
		return pesanan.UserActor{}, false
	}

	query := url.Values{
		"select": {"nama,no_hp,peran"},
		"id":     {"eq." + userID},
		"limit":  {"1"},
	}
	body, _, err := a.client.Get(r.Context(), "profiles", query, "")
	if err != nil {
		// User token is already verified; fall back to default buyer actor if profiles lookup fails.
		return pesanan.UserActor{UserID: userID, Role: "pembeli"}, true
	}

	var profiles []struct {
		Nama  string `json:"nama"`
		NoHP  string `json:"no_hp"`
		Peran string `json:"peran"`
	}
	if err := json.Unmarshal(body, &profiles); err != nil || len(profiles) == 0 {
		return pesanan.UserActor{UserID: userID, Role: "pembeli"}, true
	}

	return pesanan.UserActor{
		UserID: userID,
		Role:   profiles[0].Peran,
		Name:   profiles[0].Nama,
		Phone:  profiles[0].NoHP,
	}, true
}

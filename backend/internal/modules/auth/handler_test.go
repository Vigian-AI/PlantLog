package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

type fakeProfileRepo struct {
	profiles map[string]Profile
}

func (r *fakeProfileRepo) GetByID(_ context.Context, userID string) (Profile, error) {
	p, ok := r.profiles[userID]
	if !ok {
		return Profile{}, ErrProfileNotFound
	}
	return p, nil
}

func (r *fakeProfileRepo) Update(_ context.Context, userID string, input UpdateProfileInput) (Profile, error) {
	p, ok := r.profiles[userID]
	if !ok {
		return Profile{}, ErrProfileNotFound
	}
	p.Nama = input.Nama
	p.NoHP = input.NoHP
	r.profiles[userID] = p
	return p, nil
}

func startMockJWKSServer(t *testing.T) (*httptest.Server, *ecdsa.PrivateKey, string) {
	t.Helper()
	priv, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatalf("generate ECDSA key: %v", err)
	}
	const kid = "test-ec-kid-1"
	xBytes := priv.PublicKey.X.FillBytes(make([]byte, 32))
	yBytes := priv.PublicKey.Y.FillBytes(make([]byte, 32))

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		doc := jwksDocument{
			Keys: []jwkKey{
				{
					Kty: "EC",
					Kid: kid,
					Alg: "ES256",
					Use: "sig",
					Crv: "P-256",
					X:   base64.RawURLEncoding.EncodeToString(xBytes),
					Y:   base64.RawURLEncoding.EncodeToString(yBytes),
				},
			},
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(doc)
	}))
	t.Cleanup(srv.Close)
	return srv, priv, kid
}

func makeES256Token(t *testing.T, priv *ecdsa.PrivateKey, kid, sub, email, iss, aud string, exp time.Time) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodES256, supabaseClaims{
		Email: email,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   sub,
			Issuer:    iss,
			Audience:  jwt.ClaimStrings{aud},
			ExpiresAt: jwt.NewNumericDate(exp),
		},
	})
	tok.Header["kid"] = kid
	signed, err := tok.SignedString(priv)
	if err != nil {
		t.Fatalf("sign ES256 jwt: %v", err)
	}
	return signed
}

func makeHS256Token(t *testing.T, secret, sub, email, iss, aud string, exp time.Time) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodHS256, supabaseClaims{
		Email: email,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   sub,
			Issuer:    iss,
			Audience:  jwt.ClaimStrings{aud},
			ExpiresAt: jwt.NewNumericDate(exp),
		},
	})
	signed, err := tok.SignedString([]byte(secret))
	if err != nil {
		t.Fatalf("sign HS256 jwt: %v", err)
	}
	return signed
}

func TestJWKSAuthChecksExpIssAudAndBlocksRoleEscalation(t *testing.T) {
	jwksSrv, priv, kid := startMockJWKSServer(t)
	const projectURL = "https://plantlog.supabase.co"
	const expectedIss = projectURL + "/auth/v1"

	repo := &fakeProfileRepo{
		profiles: map[string]Profile{
			"user-1": {
				ID:        "user-1",
				Nama:      "Indah",
				Peran:     RolePembeli,
				CreatedAt: time.Now(),
			},
		},
	}

	verifier := NewSupabaseTokenVerifier(VerifierConfig{
		SupabaseURL: projectURL,
		JWKSURL:     jwksSrv.URL,
	})
	mod := NewModule(verifier, repo)
	mux := http.NewServeMux()
	mod.RegisterRoutes(mux, nil)

	// 1. Missing token -> 401
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/me", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", rec.Code)
	}

	// 2. Expired ES256 token -> 401
	expiredTok := makeES256Token(t, priv, kid, "user-1", "indah@plantlog.id", expectedIss, "authenticated", time.Now().Add(-time.Minute))
	req := httptest.NewRequest(http.MethodGet, "/api/v1/me", nil)
	req.Header.Set("Authorization", "Bearer "+expiredTok)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for expired token, got %d", rec.Code)
	}

	// 3. Wrong issuer -> 401
	badIssTok := makeES256Token(t, priv, kid, "user-1", "indah@plantlog.id", "https://evil.supabase.co/auth/v1", "authenticated", time.Now().Add(time.Hour))
	req = httptest.NewRequest(http.MethodGet, "/api/v1/me", nil)
	req.Header.Set("Authorization", "Bearer "+badIssTok)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for wrong issuer, got %d", rec.Code)
	}

	// 4. Wrong audience -> 401
	badAudTok := makeES256Token(t, priv, kid, "user-1", "indah@plantlog.id", expectedIss, "anon", time.Now().Add(time.Hour))
	req = httptest.NewRequest(http.MethodGet, "/api/v1/me", nil)
	req.Header.Set("Authorization", "Bearer "+badAudTok)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for wrong audience, got %d", rec.Code)
	}

	// 5. HS256 rejected when legacy secret is not configured -> 401
	hsTok := makeHS256Token(t, "some-secret", "user-1", "indah@plantlog.id", expectedIss, "authenticated", time.Now().Add(time.Hour))
	req = httptest.NewRequest(http.MethodGet, "/api/v1/me", nil)
	req.Header.Set("Authorization", "Bearer "+hsTok)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for HS256 when secret unset, got %d", rec.Code)
	}

	// 6. Valid ES256 token -> 200
	validTok := makeES256Token(t, priv, kid, "user-1", "indah@plantlog.id", expectedIss, "authenticated", time.Now().Add(time.Hour))
	req = httptest.NewRequest(http.MethodGet, "/api/v1/me", nil)
	req.Header.Set("Authorization", "Bearer "+validTok)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid JWKS token, got %d: %s", rec.Code, rec.Body.String())
	}

	var got struct {
		Data Profile `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatalf("decode /me response: %v", err)
	}
	if got.Data.Nama != "Indah" || got.Data.Email != "indah@plantlog.id" || got.Data.Peran != RolePembeli {
		t.Fatalf("unexpected profile: %+v", got.Data)
	}

	// 7. PUT /api/v1/me trying to escalate peran -> 400 (unknown field rejected)
	tamperReq := httptest.NewRequest(http.MethodPut, "/api/v1/me", strings.NewReader(`{"nama":"Indah","peran":"penjual"}`))
	tamperReq.Header.Set("Authorization", "Bearer "+validTok)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, tamperReq)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when PUT /me includes peran, got %d", rec.Code)
	}
	if repo.profiles["user-1"].Peran != RolePembeli {
		t.Fatal("role must never be modified via PUT /api/v1/me")
	}

	// 8. Valid PUT /api/v1/me updates nama & no_hp
	updateReq := httptest.NewRequest(http.MethodPut, "/api/v1/me", strings.NewReader(`{"nama":"Indah Sari","no_hp":"081234567890"}`))
	updateReq.Header.Set("Authorization", "Bearer "+validTok)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, updateReq)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on PUT /me, got %d: %s", rec.Code, rec.Body.String())
	}
}

func TestRequireRoleGuardAndLegacyHS256(t *testing.T) {
	const secret = "legacy-jwt-secret-123456"
	const projectURL = "https://plantlog.supabase.co"
	const expectedIss = projectURL + "/auth/v1"

	repo := &fakeProfileRepo{
		profiles: map[string]Profile{
			"buyer-1":  {ID: "buyer-1", Nama: "Buyer", Peran: RolePembeli},
			"seller-1": {ID: "seller-1", Nama: "Seller", Peran: RolePenjual},
		},
	}
	guard := NewGuard(NewSupabaseTokenVerifier(VerifierConfig{
		SupabaseURL: projectURL,
		JWTSecret:   secret,
	}), repo)

	protected := guard.Authenticate(
		guard.RequireRole(RolePenjual)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusOK)
		})),
	)

	buyerToken := makeHS256Token(t, secret, "buyer-1", "buyer@plantlog.id", expectedIss, "authenticated", time.Now().Add(time.Hour))
	reqBuyer := httptest.NewRequest(http.MethodPost, "/seller-only", nil)
	reqBuyer.Header.Set("Authorization", "Bearer "+buyerToken)
	recBuyer := httptest.NewRecorder()
	protected.ServeHTTP(recBuyer, reqBuyer)
	if recBuyer.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for buyer, got %d", recBuyer.Code)
	}

	sellerToken := makeHS256Token(t, secret, "seller-1", "seller@plantlog.id", expectedIss, "authenticated", time.Now().Add(time.Hour))
	reqSeller := httptest.NewRequest(http.MethodPost, "/seller-only", nil)
	reqSeller.Header.Set("Authorization", "Bearer "+sellerToken)
	recSeller := httptest.NewRecorder()
	protected.ServeHTTP(recSeller, reqSeller)
	if recSeller.Code != http.StatusOK {
		t.Fatalf("expected 200 for seller, got %d", recSeller.Code)
	}
}

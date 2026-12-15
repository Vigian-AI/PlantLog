package auth

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"

	"plantlog/backend/internal/platform/httpx"
)

type contextKey string

const identityCtxKey contextKey = "auth_identity"

// TokenVerifier validates a Supabase bearer token and returns the user's ID and email.
type TokenVerifier interface {
	Verify(ctx context.Context, token string) (userID string, email string, err error)
}

// VerifierConfig configures Supabase JWT verification via JWKS (default) or legacy HS256 secret.
type VerifierConfig struct {
	SupabaseURL string
	JWKSURL     string
	JWTSecret   string
	Audience    string
}

// SupabaseTokenVerifier verifies Supabase JWTs via JWKS (/auth/v1/.well-known/jwks.json),
// falling back to HS256 ONLY when the token uses HMAC and a legacy JWT secret is configured.
// Always enforces exp, iss ({SupabaseURL}/auth/v1), and aud (authenticated).
type SupabaseTokenVerifier struct {
	expectedIssuer   string
	expectedAudience string
	jwtSecret        []byte
	jwks             *jwksCache
}

func NewSupabaseTokenVerifier(cfg VerifierConfig) *SupabaseTokenVerifier {
	base := strings.TrimRight(strings.TrimSpace(cfg.SupabaseURL), "/")
	jwksURL := strings.TrimSpace(cfg.JWKSURL)
	if jwksURL == "" && base != "" {
		jwksURL = base + "/auth/v1/.well-known/jwks.json"
	}
	issuer := ""
	if base != "" {
		issuer = base + "/auth/v1"
	}
	aud := strings.TrimSpace(cfg.Audience)
	if aud == "" {
		aud = "authenticated"
	}
	var cache *jwksCache
	if jwksURL != "" {
		cache = newJWKSCache(jwksURL)
	}
	return &SupabaseTokenVerifier{
		expectedIssuer:   issuer,
		expectedAudience: aud,
		jwtSecret:        []byte(strings.TrimSpace(cfg.JWTSecret)),
		jwks:             cache,
	}
}

type supabaseClaims struct {
	Email string `json:"email"`
	jwt.RegisteredClaims
}

func (v *SupabaseTokenVerifier) Verify(ctx context.Context, tokenStr string) (string, string, error) {
	claims := &supabaseClaims{}
	opts := []jwt.ParserOption{
		jwt.WithExpirationRequired(),
		jwt.WithValidMethods([]string{"ES256", "ES384", "ES512", "RS256", "RS384", "RS512", "HS256", "HS384", "HS512"}),
	}
	if v.expectedIssuer != "" {
		opts = append(opts, jwt.WithIssuer(v.expectedIssuer))
	}
	if v.expectedAudience != "" {
		opts = append(opts, jwt.WithAudience(v.expectedAudience))
	}

	parsed, err := jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (any, error) {
		switch t.Method.(type) {
		case *jwt.SigningMethodECDSA, *jwt.SigningMethodRSA:
			if v.jwks == nil {
				return nil, errors.New("JWKS tidak tersedia untuk verifikasi token asimetris")
			}
			kid, _ := t.Header["kid"].(string)
			return v.jwks.Key(ctx, kid)
		case *jwt.SigningMethodHMAC:
			if len(v.jwtSecret) == 0 {
				return nil, errors.New("token HS256 ditolak: SUPABASE_JWT_SECRET tidak dikonfigurasi")
			}
			return v.jwtSecret, nil
		default:
			return nil, fmt.Errorf("algoritma JWT tidak didukung: %v", t.Header["alg"])
		}
	}, opts...)
	if err != nil || !parsed.Valid {
		return "", "", fmt.Errorf("token JWT tidak valid: %w", err)
	}
	if claims.Subject == "" {
		return "", "", errors.New("claim sub tidak ditemukan pada token")
	}
	return claims.Subject, claims.Email, nil
}

// Guard provides HTTP middlewares for authentication and role-based authorization.
type Guard struct {
	verifier TokenVerifier
	repo     Repository
}

func NewGuard(verifier TokenVerifier, repo Repository) *Guard {
	return &Guard{
		verifier: verifier,
		repo:     repo,
	}
}

// IdentityFromContext extracts the authenticated Identity placed by Guard.Authenticate.
func IdentityFromContext(ctx context.Context) (Identity, bool) {
	identity, ok := ctx.Value(identityCtxKey).(Identity)
	return identity, ok
}

// WithIdentity attaches an Identity to a context (useful in tests).
func WithIdentity(ctx context.Context, identity Identity) context.Context {
	return context.WithValue(ctx, identityCtxKey, identity)
}

// Authenticate verifies the Bearer JWT and loads the user's role from public.profiles in DB
// (never trusting user_metadata in JWT).
func (g *Guard) Authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
		if !strings.HasPrefix(strings.ToLower(authHeader), "bearer ") {
			httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
			return
		}
		token := strings.TrimSpace(authHeader[len("bearer "):])
		if token == "" {
			httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
			return
		}

		userID, email, err := g.verifier.Verify(r.Context(), token)
		if err != nil {
			httpx.WriteError(w, http.StatusUnauthorized, "Sesi login tidak valid atau telah berakhir")
			return
		}

		profile, err := g.repo.GetByID(r.Context(), userID)
		if errors.Is(err, ErrProfileNotFound) {
			httpx.WriteError(w, http.StatusUnauthorized, "Profil pengguna belum terdaftar")
			return
		}
		if err != nil {
			httpx.WriteError(w, http.StatusBadGateway, "Gagal memverifikasi peran pengguna")
			return
		}

		identity := Identity{
			UserID: profile.ID,
			Email:  email,
			Role:   profile.Peran,
		}
		next.ServeHTTP(w, r.WithContext(WithIdentity(r.Context(), identity)))
	})
}

// RequireRole ensures the authenticated user has one of the allowed roles (e.g. pembeli, penjual).
func (g *Guard) RequireRole(roles ...string) httpx.Middleware {
	allowed := make(map[string]struct{}, len(roles))
	for _, role := range roles {
		allowed[role] = struct{}{}
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			identity, ok := IdentityFromContext(r.Context())
			if !ok {
				httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
				return
			}
			if _, permitted := allowed[identity.Role]; !permitted {
				msg := "Anda tidak memiliki izin untuk mengakses fitur ini"
				if len(roles) == 1 && roles[0] == RolePenjual {
					msg = "Akses khusus penjual"
				}
				httpx.WriteError(w, http.StatusForbidden, msg)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

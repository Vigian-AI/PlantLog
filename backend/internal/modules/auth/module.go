package auth

import (
	"net/http"

	"plantlog/backend/internal/platform/httpx"
)

// AuthMiddleware is the narrow interface other modules depend on for authentication and RBAC.
type AuthMiddleware interface {
	Authenticate(next http.Handler) http.Handler
	RequireRole(roles ...string) httpx.Middleware
}

// Module wires the auth feature (JWT guard, role guard, /me endpoints).
type Module struct {
	Guard   *Guard
	Service *Service
	Handler *Handler
}

func NewModule(verifier TokenVerifier, repo Repository) *Module {
	service := NewService(repo)
	guard := NewGuard(verifier, repo)
	handler := NewHandler(service)
	return &Module{
		Guard:   guard,
		Service: service,
		Handler: handler,
	}
}

func (m *Module) RegisterRoutes(mux *http.ServeMux, authLimiter *httpx.RateLimiter) {
	wrap := func(h http.HandlerFunc) http.Handler {
		middlewares := []httpx.Middleware{}
		if authLimiter != nil {
			middlewares = append(middlewares, authLimiter.Middleware())
		}
		middlewares = append(middlewares, m.Guard.Authenticate)
		return httpx.Chain(h, middlewares...)
	}

	mux.Handle("GET /api/v1/me", wrap(m.Handler.GetMe))
	mux.Handle("PUT /api/v1/me", wrap(m.Handler.UpdateMe))
}

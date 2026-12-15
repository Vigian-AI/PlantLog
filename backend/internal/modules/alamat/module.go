package alamat

import (
	"context"
	"net/http"

	"plantlog/backend/internal/modules/auth"
)

// Provider exposes address lookups to other modules (e.g. pengiriman, pesanan).
type Provider interface {
	GetByID(ctx context.Context, identity auth.Identity, id string) (Alamat, error)
	GetStoreAddress(ctx context.Context) (Alamat, error)
}

// Module wires the alamat feature.
type Module struct {
	Service *Service
	Handler *Handler
}

func NewModule(repo Repository) *Module {
	service := NewService(repo)
	return &Module{
		Service: service,
		Handler: NewHandler(service),
	}
}

func (m *Module) RegisterRoutes(mux *http.ServeMux, authMW auth.AuthMiddleware) {
	mux.Handle("GET /api/v1/alamat", authMW.Authenticate(http.HandlerFunc(m.Handler.List)))
	mux.Handle("GET /api/v1/alamat/{id}", authMW.Authenticate(http.HandlerFunc(m.Handler.Get)))
	mux.Handle("POST /api/v1/alamat", authMW.Authenticate(http.HandlerFunc(m.Handler.Create)))
	mux.Handle("PUT /api/v1/alamat/{id}", authMW.Authenticate(http.HandlerFunc(m.Handler.Update)))
	mux.Handle("DELETE /api/v1/alamat/{id}", authMW.Authenticate(http.HandlerFunc(m.Handler.Delete)))
}

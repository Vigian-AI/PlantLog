package pesanan

import "plantlog/backend/internal/modules/pembayaran"

type Module struct {
	Service *Service
	Handler *Handler
}

func NewModule(repo Repository, paymentService pembayaran.ServiceInterface, auth ActorResolver, expiryMinutes int) *Module {
	service := NewService(repo, paymentService, expiryMinutes)
	handler := NewHandler(service, auth)
	return &Module{
		Service: service,
		Handler: handler,
	}
}

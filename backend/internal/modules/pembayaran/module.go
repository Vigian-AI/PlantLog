package pembayaran

import "context"

// PaymentProvider abstracts payment gateways (Midtrans, DOKU, Xendit).
type PaymentProvider interface {
	Name() string
	CreateTransaction(ctx context.Context, input CreateTransactionInput) (GatewayTransaction, error)
	VerifyWebhookSignature(notif WebhookNotification) bool
	MapStatus(notif WebhookNotification) string
}

// OrderStatusUpdater is implemented by the pesanan module to avoid circular imports.
type OrderStatusUpdater interface {
	MarkOrderPaid(ctx context.Context, orderID string) error
}

// ServiceInterface is the public contract exposed to other modules (e.g. pesanan).
type ServiceInterface interface {
	CreatePayment(ctx context.Context, input CreateTransactionInput) (Payment, error)
	GetByOrderID(ctx context.Context, orderID string) (Payment, error)
	ConfirmManualPayment(ctx context.Context, orderID string) (Payment, error)
}

type Module struct {
	Service *Service
	Handler *Handler
}

func NewModule(repo Repository, provider PaymentProvider, auth AuthVerifier) *Module {
	service := NewService(repo, provider, nil)
	handler := NewHandler(service, auth)
	return &Module{
		Service: service,
		Handler: handler,
	}
}

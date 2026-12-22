package pembayaran

import (
	"context"
	"crypto/sha512"
	"encoding/hex"
	"encoding/json"
	"errors"
	"testing"
	"time"
)

type memoryPaymentRepo struct {
	payment     Payment
	updateCount int
}

func (m *memoryPaymentRepo) Create(_ context.Context, p Payment) (Payment, error) {
	p.ID = "pay-1"
	m.payment = p
	return p, nil
}

func (m *memoryPaymentRepo) FindByReferensi(_ context.Context, ref string) (Payment, error) {
	if m.payment.Referensi != ref {
		return Payment{}, ErrNotFound
	}
	return m.payment, nil
}

func (m *memoryPaymentRepo) FindByOrderID(_ context.Context, orderID string) (Payment, error) {
	if m.payment.PesananID != orderID {
		return Payment{}, ErrNotFound
	}
	return m.payment, nil
}

func (m *memoryPaymentRepo) UpdateWebhookResult(_ context.Context, _ string, status, metode string, payload json.RawMessage, paidAt *time.Time) (Payment, error) {
	m.updateCount++
	m.payment.Status = status
	m.payment.Metode = metode
	m.payment.Payload = payload
	m.payment.DibayarPada = paidAt
	return m.payment, nil
}

type stubOrderUpdater struct {
	called int
	lastID string
}

func (s *stubOrderUpdater) MarkOrderPaid(_ context.Context, orderID string) error {
	s.called++
	s.lastID = orderID
	return nil
}

func midtransSignature(orderID, statusCode, grossAmount, serverKey string) string {
	sum := sha512.Sum512([]byte(orderID + statusCode + grossAmount + serverKey))
	return hex.EncodeToString(sum[:])
}

func TestWebhookIdempotencyAndSignature(t *testing.T) {
	const serverKey = "SB-Mid-server-test-key"
	repo := &memoryPaymentRepo{
		payment: Payment{
			ID:        "pay-1",
			PesananID: "order-1",
			Gateway:   "midtrans",
			Referensi: "PL-20261209-ABC123",
			Status:    StatusPending,
			Jumlah:    150000,
		},
	}
	updater := &stubOrderUpdater{}
	provider := NewMidtransProvider(serverKey, false)
	svc := NewService(repo, provider, updater)

	validPayload, _ := json.Marshal(WebhookNotification{
		OrderID:           "PL-20261209-ABC123",
		StatusCode:        "200",
		GrossAmount:       "150000.00",
		TransactionStatus: "settlement",
		PaymentType:       "qris",
		SignatureKey:      midtransSignature("PL-20261209-ABC123", "200", "150000.00", serverKey),
	})

	// 1. Invalid signature must be rejected
	badSigPayload := []byte(`{"order_id":"PL-20261209-ABC123","status_code":"200","gross_amount":"150000.00","transaction_status":"settlement","signature_key":"bad"}`)
	if _, err := svc.HandleWebhook(context.Background(), badSigPayload); !errors.Is(err, ErrInvalidSignature) {
		t.Fatalf("expected ErrInvalidSignature, got %v", err)
	}

	// 2. First valid webhook marks paid and updates order once
	res, err := svc.HandleWebhook(context.Background(), validPayload)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.Status != StatusPaid {
		t.Fatalf("expected status paid, got %s", res.Status)
	}
	if updater.called != 1 || repo.updateCount != 1 {
		t.Fatalf("expected 1 update, got updater=%d repo=%d", updater.called, repo.updateCount)
	}

	// 3. Duplicate webhook must be idempotent (no second update)
	res2, err := svc.HandleWebhook(context.Background(), validPayload)
	if err != nil {
		t.Fatalf("unexpected error on duplicate webhook: %v", err)
	}
	if res2.Status != StatusPaid {
		t.Fatalf("expected status paid, got %s", res2.Status)
	}
	if updater.called != 1 || repo.updateCount != 1 {
		t.Fatalf("duplicate webhook processed twice: updater=%d repo=%d", updater.called, repo.updateCount)
	}
}

func TestWebhookAmountMismatch(t *testing.T) {
	const serverKey = "SB-Mid-server-test-key"
	repo := &memoryPaymentRepo{
		payment: Payment{
			ID:        "pay-1",
			PesananID: "order-1",
			Referensi: "PL-20261209-XYZ",
			Status:    StatusPending,
			Jumlah:    200000,
		},
	}
	svc := NewService(repo, NewMidtransProvider(serverKey, false), &stubOrderUpdater{})
	payload, _ := json.Marshal(WebhookNotification{
		OrderID:           "PL-20261209-XYZ",
		StatusCode:        "200",
		GrossAmount:       "100000.00",
		TransactionStatus: "settlement",
		SignatureKey:      midtransSignature("PL-20261209-XYZ", "200", "100000.00", serverKey),
	})

	if _, err := svc.HandleWebhook(context.Background(), payload); !errors.Is(err, ErrAmountMismatch) {
		t.Fatalf("expected ErrAmountMismatch, got %v", err)
	}
}

func TestCreatePaymentTunaiTFAndQRIS(t *testing.T) {
	repo := &memoryPaymentRepo{}
	svc := NewService(repo, NewMidtransProvider("", false), &stubOrderUpdater{})

	cash, err := svc.CreatePayment(context.Background(), CreateTransactionInput{
		PesananID: "order-cash",
		OrderCode: "PL-CASH-1",
		Amount:    85000,
		Metode:    MethodTunai,
	})
	if err != nil {
		t.Fatalf("unexpected error creating tunai payment: %v", err)
	}
	if cash.Gateway != "manual" || cash.Metode != MethodTunai || cash.PaymentURL != "" {
		t.Fatalf("unexpected tunai payment: %+v", cash)
	}

	for _, method := range []string{MethodTF, MethodQRIS} {
		p, err := svc.CreatePayment(context.Background(), CreateTransactionInput{
			PesananID: "order-" + method,
			OrderCode: "PL-" + method,
			Amount:    120000,
			Metode:    method,
		})
		if err != nil {
			t.Fatalf("unexpected error creating %s payment: %v", method, err)
		}
		if p.Gateway != "dummy" || p.Metode != method || p.PaymentURL != "" {
			t.Fatalf("unexpected %s payment: %+v", method, p)
		}
	}

	updater := &stubOrderUpdater{}
	svcWithUpdater := NewService(repo, NewMidtransProvider("", false), updater)
	_, _ = svcWithUpdater.CreatePayment(context.Background(), CreateTransactionInput{
		PesananID: "order-cash-confirm",
		OrderCode: "PL-CASH-2",
		Amount:    50000,
		Metode:    MethodTunai,
	})
	confirmed, err := svcWithUpdater.ConfirmManualPayment(context.Background(), "order-cash-confirm")
	if err != nil {
		t.Fatalf("unexpected error confirming manual payment: %v", err)
	}
	if confirmed.Status != StatusPaid || updater.called != 1 {
		t.Fatalf("expected paid status and order updater called once, got status=%s updater=%d", confirmed.Status, updater.called)
	}

	_, _ = svcWithUpdater.CreatePayment(context.Background(), CreateTransactionInput{
		PesananID: "order-tf-sim",
		OrderCode: "PL-TF-SIM",
		Amount:    90000,
		Metode:    MethodTF,
	})
	simulated, err := svcWithUpdater.SimulateDummyPayment(context.Background(), "order-tf-sim")
	if err != nil {
		t.Fatalf("unexpected error simulating dummy payment: %v", err)
	}
	if simulated.Status != StatusPaid || updater.called != 2 {
		t.Fatalf("expected paid status after dummy simulation, got status=%s updater=%d", simulated.Status, updater.called)
	}
}

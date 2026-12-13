package pembayaran

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type stubAuthVerifier struct {
	userID string
	ok     bool
}

func (s stubAuthVerifier) UserID(_ *http.Request) (string, bool) {
	return s.userID, s.ok
}

func TestWebhookHandlerRejectsInvalidSignatureAndAcceptsValid(t *testing.T) {
	const serverKey = "SB-Mid-server-handler-test"
	repo := &memoryPaymentRepo{
		payment: Payment{
			ID:        "pay-1",
			PesananID: "order-1",
			Gateway:   "midtrans",
			Referensi: "PL-20261213-0001",
			Status:    StatusPending,
			Jumlah:    100000,
		},
	}
	svc := NewService(repo, NewMidtransProvider(serverKey, false), &stubOrderUpdater{})
	h := NewHandler(svc, stubAuthVerifier{userID: "user-1", ok: true})

	mux := http.NewServeMux()
	h.RegisterRoutes(mux)

	// Invalid signature -> 401
	badReq := httptest.NewRequest(http.MethodPost, "/api/v1/webhook/pembayaran", strings.NewReader(
		`{"order_id":"PL-20261213-0001","status_code":"200","gross_amount":"100000.00","transaction_status":"settlement","signature_key":"bad"}`,
	))
	badRec := httptest.NewRecorder()
	mux.ServeHTTP(badRec, badReq)
	if badRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for bad signature, got %d: %s", badRec.Code, badRec.Body.String())
	}

	// Valid signature -> 200
	validBody, _ := json.Marshal(WebhookNotification{
		OrderID:           "PL-20261213-0001",
		StatusCode:        "200",
		GrossAmount:       "100000.00",
		TransactionStatus: "settlement",
		PaymentType:       "qris",
		SignatureKey:      midtransSignature("PL-20261213-0001", "200", "100000.00", serverKey),
	})
	okReq := httptest.NewRequest(http.MethodPost, "/api/v1/webhook/pembayaran", strings.NewReader(string(validBody)))
	okRec := httptest.NewRecorder()
	mux.ServeHTTP(okRec, okReq)
	if okRec.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid webhook, got %d: %s", okRec.Code, okRec.Body.String())
	}
}

func TestPaymentStatusHandlerRequiresAuth(t *testing.T) {
	repo := &memoryPaymentRepo{
		payment: Payment{
			ID:        "pay-1",
			PesananID: "order-1",
			Status:    StatusPending,
		},
	}
	svc := NewService(repo, NewMidtransProvider("key", false), &stubOrderUpdater{})
	h := NewHandler(svc, stubAuthVerifier{ok: false})

	mux := http.NewServeMux()
	h.RegisterRoutes(mux)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/pembayaran/order-1", nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without auth, got %d", rec.Code)
	}
}

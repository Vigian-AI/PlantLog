package pesanan

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type stubActorResolver struct {
	actor UserActor
	ok    bool
}

func (s stubActorResolver) ResolveActor(_ *http.Request) (UserActor, bool) {
	return s.actor, s.ok
}

func TestOrderHandlerCheckoutAndAuthorization(t *testing.T) {
	repo := &stubOrderRepo{}
	svc := NewService(repo, &stubPaymentSvc{}, 30)

	// Unauthenticated checkout -> 401
	unauthMux := http.NewServeMux()
	NewHandler(svc, stubActorResolver{ok: false}).RegisterRoutes(unauthMux)

	req := httptest.NewRequest(http.MethodPost, "/api/v1/pesanan", strings.NewReader(`{}`))
	rec := httptest.NewRecorder()
	unauthMux.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for unauthenticated checkout, got %d", rec.Code)
	}

	// Authenticated checkout -> 201
	buyerMux := http.NewServeMux()
	NewHandler(svc, stubActorResolver{
		actor: UserActor{UserID: "buyer-1", Role: "pembeli", Name: "Wahyu"},
		ok:    true,
	}).RegisterRoutes(buyerMux)

	validCheckout := `{
		"items":[{"tanaman_id":"plant-1","jumlah":1}],
		"alamat_kirim":{"label":"Rumah","penerima":"Wahyu","no_hp":"081234","alamat_lengkap":"Jl. Melati 1"},
		"kurir":"jne","layanan":"REG","opsi_packing":"kardus","ongkir":22000
	}`
	checkoutReq := httptest.NewRequest(http.MethodPost, "/api/v1/pesanan", strings.NewReader(validCheckout))
	checkoutRec := httptest.NewRecorder()
	buyerMux.ServeHTTP(checkoutRec, checkoutReq)
	if checkoutRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for checkout, got %d: %s", checkoutRec.Code, checkoutRec.Body.String())
	}

	// Buyer attempting seller process endpoint -> 403
	processReq := httptest.NewRequest(http.MethodPut, "/api/v1/pesanan/order-1/proses", nil)
	processRec := httptest.NewRecorder()
	buyerMux.ServeHTTP(processRec, processReq)
	if processRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for buyer calling proses, got %d: %s", processRec.Code, processRec.Body.String())
	}
}

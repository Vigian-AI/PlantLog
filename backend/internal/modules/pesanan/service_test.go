package pesanan

import (
	"context"
	"errors"
	"testing"
	"time"

	"plantlog/backend/internal/modules/pembayaran"
)

type stubOrderRepo struct {
	lastCheckout      CheckoutDBParams
	order             Order
	plantOwners       map[string]PlantOwnerInfo
	setOrderSellerErr error
	selfPickupOff     bool
	hasClaim          bool
	cancelled         bool
	released          int
}

func (s *stubOrderRepo) CheckoutAtomic(_ context.Context, params CheckoutDBParams) (Order, error) {
	s.lastCheckout = params
	subtotal := 120000.0
	feePlatform := float64(int(subtotal*0.05 + 0.5))
	s.order = Order{
		ID:           "order-1",
		Kode:         params.Kode,
		PembeliID:    params.PembeliID,
		Status:       StatusMenungguBayar,
		Subtotal:     subtotal,
		BiayaPacking: params.BiayaPacking,
		Ongkir:       params.Ongkir,
		FeePlatform:  feePlatform,
		Total:        subtotal + params.BiayaPacking + params.Ongkir + feePlatform,
		Kurir:        params.Kurir,
		Layanan:      params.Layanan,
		OpsiPacking:  params.OpsiPacking,
		ExpiresAt:    params.ExpiresAt,
	}
	return s.order, nil
}

func (s *stubOrderRepo) FindPlantOwners(_ context.Context, _ []string) (map[string]PlantOwnerInfo, error) {
	if s.plantOwners == nil {
		return map[string]PlantOwnerInfo{}, nil
	}
	return s.plantOwners, nil
}

func (s *stubOrderRepo) SetOrderSeller(_ context.Context, _, sellerID, namaToko string) error {
	if s.setOrderSellerErr != nil {
		return s.setOrderSellerErr
	}
	s.order.PenjualID = sellerID
	s.order.NamaToko = namaToko
	return nil
}

func (s *stubOrderRepo) ListByBuyer(_ context.Context, _ string) ([]Order, error) {
	return []Order{s.order}, nil
}

func (s *stubOrderRepo) ListBySeller(_ context.Context, _ string) ([]Order, error) {
	return []Order{s.order}, nil
}

func (s *stubOrderRepo) ListAll(_ context.Context) ([]Order, error) {
	return []Order{s.order}, nil
}

func (s *stubOrderRepo) FindByID(_ context.Context, _ string) (Order, error) {
	if s.order.ID == "" {
		return Order{}, ErrOrderNotFound
	}
	return s.order, nil
}

func (s *stubOrderRepo) FindItemsByOrderID(_ context.Context, _ string) ([]OrderItem, error) {
	return nil, nil
}

func (s *stubOrderRepo) CancelAtomic(_ context.Context, _, _ string) error {
	s.cancelled = true
	s.order.Status = StatusDibatalkan
	return nil
}

func (s *stubOrderRepo) UpdateStatus(_ context.Context, _, status string, extra map[string]any) (Order, error) {
	s.order.Status = status
	if resi, ok := extra["no_resi"].(string); ok {
		s.order.NoResi = resi
	}
	return s.order, nil
}

func (s *stubOrderRepo) CreateClaim(_ context.Context, claim WarrantyClaim) (WarrantyClaim, error) {
	s.hasClaim = true
	claim.ID = "claim-1"
	return claim, nil
}

func (s *stubOrderRepo) HasClaim(_ context.Context, _ string) (bool, error) {
	return s.hasClaim, nil
}

func (s *stubOrderRepo) IsSelfPickupEnabled(_ context.Context, _ string) (bool, error) {
	return !s.selfPickupOff, nil
}

func (s *stubOrderRepo) ReleaseExpired(_ context.Context) (int, error) {
	s.released++
	return 1, nil
}

type stubPaymentSvc struct {
	lastInput pembayaran.CreateTransactionInput
	fail      bool
	confirmed int
}

func (s *stubPaymentSvc) CreatePayment(_ context.Context, input pembayaran.CreateTransactionInput) (pembayaran.Payment, error) {
	s.lastInput = input
	if s.fail {
		return pembayaran.Payment{}, errors.New("gateway down")
	}
	return pembayaran.Payment{
		ID:         "pay-1",
		PesananID:  input.PesananID,
		Referensi:  input.OrderCode,
		Metode:     input.Metode,
		PaymentURL: "https://app.sandbox.midtrans.com/snap/v2/vtweb/test",
	}, nil
}

func (s *stubPaymentSvc) GetByOrderID(_ context.Context, _ string) (pembayaran.Payment, error) {
	return pembayaran.Payment{}, nil
}

func (s *stubPaymentSvc) ConfirmManualPayment(_ context.Context, orderID string) (pembayaran.Payment, error) {
	s.confirmed++
	return pembayaran.Payment{
		ID:        "pay-1",
		PesananID: orderID,
		Status:    pembayaran.StatusPaid,
	}, nil
}

func TestCheckoutServerPackingAndTotal(t *testing.T) {
	repo := &stubOrderRepo{}
	paySvc := &stubPaymentSvc{}
	svc := NewService(repo, paySvc, 30)

	actor := UserActor{UserID: "buyer-1", Role: "pembeli", Name: "Wahyu"}
	res, err := svc.Checkout(context.Background(), actor, CheckoutRequest{
		Items: []CheckoutItemInput{{TanamanID: "plant-1", Jumlah: 2}},
		AlamatKirim: ShippingAddressInput{
			Label:         "Rumah",
			Penerima:      "Wahyu",
			NoHP:          "08123456789",
			AlamatLengkap: "Jl. Melati No. 1",
		},
		Kurir:       "jne",
		Layanan:     "REG",
		OpsiPacking: "kayu",
		Ongkir:      22000,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if repo.lastCheckout.BiayaPacking != 25000 {
		t.Fatalf("expected server packing fee 25000 for kayu, got %v", repo.lastCheckout.BiayaPacking)
	}
	if res.Order.Total != 173000 {
		t.Fatalf("expected total 173000, got %v", res.Order.Total)
	}
	if paySvc.lastInput.Amount != 173000 {
		t.Fatalf("expected payment amount 173000, got %v", paySvc.lastInput.Amount)
	}
	if res.Order.ExpiresAt.Before(time.Now().UTC().Add(25 * time.Minute)) {
		t.Fatalf("expected expires_at ~30m in future, got %v", res.Order.ExpiresAt)
	}
}

func TestCheckoutRollbacksOnGatewayFailure(t *testing.T) {
	repo := &stubOrderRepo{}
	paySvc := &stubPaymentSvc{fail: true}
	svc := NewService(repo, paySvc, 30)

	actor := UserActor{UserID: "buyer-1", Role: "pembeli"}
	_, err := svc.Checkout(context.Background(), actor, CheckoutRequest{
		Items: []CheckoutItemInput{{TanamanID: "plant-1", Jumlah: 1}},
		AlamatKirim: ShippingAddressInput{
			Penerima:      "Wahyu",
			NoHP:          "08123456789",
			AlamatLengkap: "Jl. Melati No. 1",
		},
	})
	if err == nil {
		t.Fatal("expected error when gateway fails")
	}
	if !repo.cancelled {
		t.Fatal("expected atomic cancel to restore stock when payment creation fails")
	}
}

func TestOrderRoleAndOwnershipGuards(t *testing.T) {
	repo := &stubOrderRepo{
		order: Order{
			ID:        "order-1",
			PembeliID: "buyer-1",
			PenjualID: "seller-1",
			Status:    StatusDibayar,
		},
	}
	svc := NewService(repo, &stubPaymentSvc{}, 30)

	// Buyer cannot process order (seller only)
	if _, err := svc.ProcessOrder(context.Background(), UserActor{UserID: "buyer-1", Role: "pembeli"}, "order-1"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for buyer process, got %v", err)
	}

	// Seller can process and input resi
	if _, err := svc.ProcessOrder(context.Background(), UserActor{UserID: "seller-1", Role: "penjual"}, "order-1"); err != nil {
		t.Fatalf("expected seller process to succeed, got %v", err)
	}
	order, err := svc.InputResi(context.Background(), UserActor{UserID: "seller-1", Role: "penjual"}, "order-1", "JNE12345")
	if err != nil {
		t.Fatalf("expected seller input resi to succeed, got %v", err)
	}
	if order.Status != StatusDikirim || order.NoResi != "JNE12345" {
		t.Fatalf("unexpected order after resi: %+v", order)
	}

	// Other buyer cannot complete order
	if _, err := svc.CompleteOrder(context.Background(), UserActor{UserID: "buyer-2", Role: "pembeli"}, "order-1"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for other buyer, got %v", err)
	}

	// Owner buyer can complete and submit warranty claim
	if _, err := svc.CompleteOrder(context.Background(), UserActor{UserID: "buyer-1", Role: "pembeli"}, "order-1"); err != nil {
		t.Fatalf("expected owner complete to succeed, got %v", err)
	}
	if _, err := svc.SubmitClaim(context.Background(), UserActor{UserID: "buyer-1", Role: "pembeli"}, "order-1", ClaimRequest{
		Catatan:   "Daun patah saat pengiriman",
		FotoBukti: "https://example.com/bukti.jpg",
	}); err != nil {
		t.Fatalf("expected claim to succeed, got %v", err)
	}
	if _, err := svc.SubmitClaim(context.Background(), UserActor{UserID: "buyer-1", Role: "pembeli"}, "order-1", ClaimRequest{
		Catatan:   "Klaim ulang",
		FotoBukti: "https://example.com/bukti2.jpg",
	}); !errors.Is(err, ErrInvalidState) {
		t.Fatalf("expected ErrInvalidState for duplicate claim, got %v", err)
	}
}

func TestCheckoutSelfPickupZeroShippingAndPaymentMethods(t *testing.T) {
	repo := &stubOrderRepo{}
	paySvc := &stubPaymentSvc{}
	svc := NewService(repo, paySvc, 30)
	actor := UserActor{UserID: "buyer-1", Role: "pembeli", Name: "Wahyu"}

	res, err := svc.Checkout(context.Background(), actor, CheckoutRequest{
		Items: []CheckoutItemInput{{TanamanID: "plant-1", Jumlah: 1}},
		AlamatKirim: ShippingAddressInput{
			Penerima: "Wahyu",
			NoHP:     "08123456789",
		},
		Kurir:            KurirAmbilSendiri,
		OpsiPacking:      "standar",
		Ongkir:           25000, // harus dipaksa menjadi 0 untuk ambil_sendiri
		MetodePembayaran: "tunai",
	})
	if err != nil {
		t.Fatalf("expected self-pickup checkout to succeed, got %v", err)
	}
	if res.Order.Ongkir != 0 {
		t.Fatalf("expected ongkir 0 for ambil_sendiri, got %.0f", res.Order.Ongkir)
	}
	if repo.lastCheckout.Layanan != "Ambil di Toko" {
		t.Fatalf("expected default layanan 'Ambil di Toko', got %q", repo.lastCheckout.Layanan)
	}
	if paySvc.lastInput.Metode != pembayaran.MethodTunai {
		t.Fatalf("expected payment method tunai, got %q", paySvc.lastInput.Metode)
	}

	if _, err := svc.Checkout(context.Background(), actor, CheckoutRequest{
		Items: []CheckoutItemInput{{TanamanID: "plant-1", Jumlah: 1}},
		AlamatKirim: ShippingAddressInput{
			Penerima:      "Wahyu",
			NoHP:          "08123456789",
			AlamatLengkap: "Jl. Melati 1",
		},
		Kurir:            "jne",
		Ongkir:           15000,
		MetodePembayaran: "crypto",
	}); !errors.Is(err, ErrValidation) {
		t.Fatalf("expected ErrValidation for invalid payment method, got %v", err)
	}

	// Bayar di Toko (tunai) must be rejected when courier is not ambil_sendiri
	if _, err := svc.Checkout(context.Background(), actor, CheckoutRequest{
		Items: []CheckoutItemInput{{TanamanID: "plant-1", Jumlah: 1}},
		AlamatKirim: ShippingAddressInput{
			Penerima:      "Wahyu",
			NoHP:          "08123456789",
			AlamatLengkap: "Jl. Melati 1",
		},
		Kurir:            "jne",
		Ongkir:           22000,
		MetodePembayaran: "tunai",
	}); !errors.Is(err, ErrValidation) {
		t.Fatalf("expected ErrValidation for tunai with non-pickup courier, got %v", err)
	}

	// Paid courier with forged ongkir below base fee must be rejected
	if _, err := svc.Checkout(context.Background(), actor, CheckoutRequest{
		Items: []CheckoutItemInput{{TanamanID: "plant-1", Jumlah: 1}},
		AlamatKirim: ShippingAddressInput{
			Penerima:      "Wahyu",
			NoHP:          "08123456789",
			AlamatLengkap: "Jl. Melati 1",
		},
		Kurir:  "jne",
		Ongkir: 0,
	}); !errors.Is(err, ErrValidation) {
		t.Fatalf("expected ErrValidation for forged zero ongkir on jne, got %v", err)
	}

	// Seller confirms payment and completes self-pickup order without resi
	seller := UserActor{UserID: "seller-1", Role: "penjual", Name: "Toko"}
	repo.order.PenjualID = seller.UserID
	if _, err := svc.ConfirmPayment(context.Background(), actor, res.Order.ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for buyer confirming payment, got %v", err)
	}
	if _, err := svc.ConfirmPayment(context.Background(), seller, res.Order.ID); err != nil {
		t.Fatalf("expected seller ConfirmPayment to succeed, got %v", err)
	}
	if paySvc.confirmed != 1 {
		t.Fatalf("expected ConfirmManualPayment called once, got %d", paySvc.confirmed)
	}
	repo.order.Status = StatusDibayar
	repo.order.PenjualID = seller.UserID
	otherSeller := UserActor{UserID: "seller-other", Role: "penjual", Name: "Toko Lain"}
	if _, err := svc.CompleteOrder(context.Background(), otherSeller, res.Order.ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden when another seller tries to complete order, got %v", err)
	}
	completed, err := svc.CompleteOrder(context.Background(), seller, res.Order.ID)
	if err != nil {
		t.Fatalf("expected seller to complete self-pickup order directly, got %v", err)
	}
	if completed.Status != StatusSelesai {
		t.Fatalf("expected status selesai, got %s", completed.Status)
	}
}

func TestCheckoutBlocksSelfOrderAndMixedStores(t *testing.T) {
	repo := &stubOrderRepo{
		plantOwners: map[string]PlantOwnerInfo{
			"plant-own":   {ID: "plant-own", PenjualID: "user-1", NamaToko: "Toko Saya"},
			"plant-other": {ID: "plant-other", PenjualID: "seller-2", NamaToko: "Toko Lain"},
		},
	}
	svc := NewService(repo, &stubPaymentSvc{}, 30)
	actor := UserActor{UserID: "user-1", Role: "penjual", Name: "Budi"}

	baseReq := CheckoutRequest{
		AlamatKirim: ShippingAddressInput{
			Penerima:      "Budi",
			NoHP:          "08123",
			AlamatLengkap: "Jl. Kenanga 1",
		},
		Kurir:  "jne",
		Ongkir: 15000,
	}

	selfReq := baseReq
	selfReq.Items = []CheckoutItemInput{{TanamanID: "plant-own", Jumlah: 1}}
	if _, err := svc.Checkout(context.Background(), actor, selfReq); !errors.Is(err, ErrValidation) {
		t.Fatalf("expected ErrValidation for self-order, got %v", err)
	}

	repo.plantOwners["plant-store-a"] = PlantOwnerInfo{ID: "plant-store-a", PenjualID: "seller-a", NamaToko: "Toko A"}
	mixedReq := baseReq
	mixedReq.Items = []CheckoutItemInput{
		{TanamanID: "plant-store-a", Jumlah: 1},
		{TanamanID: "plant-other", Jumlah: 1},
	}
	if _, err := svc.Checkout(context.Background(), actor, mixedReq); !errors.Is(err, ErrValidation) {
		t.Fatalf("expected ErrValidation for mixed stores in single checkout, got %v", err)
	}
}

func TestEstimateShippingByDistanceAndWeight(t *testing.T) {
	svc := NewService(&stubOrderRepo{}, &stubPaymentSvc{}, 30)
	oLat, oLng := -6.5971, 106.8060
	dLat, dLng := -6.2088, 106.8456

	options := svc.EstimateShipping(ShippingEstimateRequest{
		OriginLat:  &oLat,
		OriginLng:  &oLng,
		DestLat:    &dLat,
		DestLng:    &dLng,
		WeightGram: 2500,
		KurirAktif: []string{"jne", "sicepat"},
	})
	if len(options) != 2 {
		t.Fatalf("expected 2 filtered courier options, got %d", len(options))
	}
	if options[0].Kurir != "jne" || options[0].Ongkir <= 0 || options[0].JarakKm <= 10 {
		t.Fatalf("unexpected first courier estimate: %+v", options[0])
	}
}

func TestCheckoutRollbacksOnSetOrderSellerFailure(t *testing.T) {
	repo := &stubOrderRepo{
		plantOwners: map[string]PlantOwnerInfo{
			"plant-1": {ID: "plant-1", PenjualID: "seller-1", NamaToko: "Kebun Hijau"},
		},
		setOrderSellerErr: errors.New("db write error"),
	}
	svc := NewService(repo, &stubPaymentSvc{}, 30)

	_, err := svc.Checkout(context.Background(), UserActor{UserID: "buyer-1", Role: "pembeli"}, CheckoutRequest{
		Items: []CheckoutItemInput{{TanamanID: "plant-1", Jumlah: 1}},
		AlamatKirim: ShippingAddressInput{
			Penerima:      "Wahyu",
			NoHP:          "08123456789",
			AlamatLengkap: "Jl. Melati No. 1",
		},
	})
	if err == nil {
		t.Fatal("expected error when SetOrderSeller fails")
	}
	if !repo.cancelled {
		t.Fatal("expected atomic cancel rollback when SetOrderSeller fails")
	}
}

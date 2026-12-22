package pesanan

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"plantlog/backend/internal/modules/pembayaran"
)

var (
	ErrValidation = errors.New("data pesanan tidak valid")
)

type Notifier interface {
	Notify(ctx context.Context, userID, kategori, judul, pesan, referensiID, route string)
}

type Service struct {
	repo           Repository
	paymentService pembayaran.ServiceInterface
	paymentExpiry  time.Duration
	notifier       Notifier
}

func NewService(repo Repository, paymentService pembayaran.ServiceInterface, paymentExpiryMinutes int) *Service {
	if paymentExpiryMinutes <= 0 {
		paymentExpiryMinutes = 30
	}
	return &Service{
		repo:           repo,
		paymentService: paymentService,
		paymentExpiry:  time.Duration(paymentExpiryMinutes) * time.Minute,
	}
}

func (s *Service) SetNotifier(n Notifier) {
	s.notifier = n
}

func (s *Service) notify(ctx context.Context, userID, kategori, judul, pesan, refID, route string) {
	if s.notifier == nil || strings.TrimSpace(userID) == "" {
		return
	}
	s.notifier.Notify(ctx, userID, kategori, judul, pesan, refID, route)
}

// PlatformFeeRate is the server-enforced 5% platform service fee rate on product subtotal.
const PlatformFeeRate = 0.05

// PackingFee calculates server-side packing fee so client values are never trusted.
func PackingFee(opsi string) (string, float64) {
	switch strings.ToLower(strings.TrimSpace(opsi)) {
	case "kayu":
		return "kayu", 25000
	case "kardus":
		return "kardus", 10000
	default:
		return "standar", 0
	}
}

// NormalizePaymentMethod validates the requested payment method.
func NormalizePaymentMethod(method string) (string, error) {
	normalized := strings.ToLower(strings.TrimSpace(method))
	switch normalized {
	case "", pembayaran.MethodTunai, pembayaran.MethodTF, pembayaran.MethodQRIS:
		return normalized, nil
	default:
		return "", fmt.Errorf("%w: metode pembayaran tidak valid", ErrValidation)
	}
}

func (s *Service) Checkout(ctx context.Context, actor UserActor, req CheckoutRequest) (CheckoutResponse, error) {
	if len(req.Items) == 0 {
		return CheckoutResponse{}, fmt.Errorf("%w: minimal satu tanaman harus dipilih", ErrValidation)
	}
	plantIDs := make([]string, 0, len(req.Items))
	for _, item := range req.Items {
		if strings.TrimSpace(item.TanamanID) == "" || item.Jumlah <= 0 {
			return CheckoutResponse{}, fmt.Errorf("%w: item dan jumlah harus valid", ErrValidation)
		}
		plantIDs = append(plantIDs, item.TanamanID)
	}

	owners, err := s.repo.FindPlantOwners(ctx, plantIDs)
	if err != nil {
		return CheckoutResponse{}, err
	}
	var sellerID, namaToko string
	for _, item := range req.Items {
		info, ok := owners[item.TanamanID]
		if !ok || info.PenjualID == "" {
			if len(owners) > 0 {
				return CheckoutResponse{}, fmt.Errorf("%w: produk tidak memiliki penjual yang valid", ErrValidation)
			}
			continue
		}
		if info.PenjualID == actor.UserID {
			return CheckoutResponse{}, fmt.Errorf("%w: tidak dapat membeli tanaman dari toko Anda sendiri", ErrValidation)
		}
		if sellerID == "" {
			sellerID = info.PenjualID
			namaToko = info.NamaToko
		} else if sellerID != info.PenjualID {
			return CheckoutResponse{}, fmt.Errorf("%w: item dari toko berbeda harus dipisah per pesanan", ErrValidation)
		}
	}

	kurir := strings.TrimSpace(req.Kurir)
	layanan := strings.TrimSpace(req.Layanan)
	estimasiHari := strings.TrimSpace(req.EstimasiHari)
	ongkir := req.Ongkir
	isSelfPickup := strings.EqualFold(kurir, KurirAmbilSendiri)

	if isSelfPickup {
		if sellerID != "" {
			enabled, err := s.repo.IsSelfPickupEnabled(ctx, sellerID)
			if err != nil {
				return CheckoutResponse{}, err
			}
			if !enabled {
				return CheckoutResponse{}, fmt.Errorf("%w: toko tidak mengaktifkan layanan ambil sendiri", ErrValidation)
			}
		}
		kurir = KurirAmbilSendiri
		if layanan == "" {
			layanan = "Ambil di Toko"
		}
		if estimasiHari == "" {
			estimasiHari = "Siap hari ini"
		}
		ongkir = 0
		if strings.TrimSpace(req.AlamatKirim.AlamatLengkap) == "" {
			if namaToko != "" {
				req.AlamatKirim.AlamatLengkap = "Ambil di Toko (" + namaToko + ")"
			} else {
				req.AlamatKirim.AlamatLengkap = "Ambil di Toko"
			}
		}
		if strings.TrimSpace(req.AlamatKirim.Label) == "" {
			req.AlamatKirim.Label = "Ambil Sendiri"
		}
	} else if minFee, known := MinCourierFee(kurir); known && ongkir < minFee {
		return CheckoutResponse{}, fmt.Errorf("%w: ongkir tidak valid untuk kurir %s", ErrValidation, kurir)
	}

	if strings.TrimSpace(req.AlamatKirim.Penerima) == "" ||
		strings.TrimSpace(req.AlamatKirim.NoHP) == "" ||
		strings.TrimSpace(req.AlamatKirim.AlamatLengkap) == "" {
		return CheckoutResponse{}, fmt.Errorf("%w: alamat pengiriman wajib lengkap", ErrValidation)
	}
	if ongkir < 0 {
		return CheckoutResponse{}, fmt.Errorf("%w: ongkir tidak valid", ErrValidation)
	}

	metodePembayaran, err := NormalizePaymentMethod(req.MetodePembayaran)
	if err != nil {
		return CheckoutResponse{}, err
	}
	if metodePembayaran == pembayaran.MethodTunai && kurir != KurirAmbilSendiri {
		return CheckoutResponse{}, fmt.Errorf("%w: pembayaran Bayar di Toko hanya tersedia untuk opsi Ambil Sendiri", ErrValidation)
	}

	alamatJSON, err := json.Marshal(req.AlamatKirim)
	if err != nil {
		return CheckoutResponse{}, fmt.Errorf("encode alamat: %w", err)
	}

	opsiPacking, biayaPacking := PackingFee(req.OpsiPacking)
	expiresAt := time.Now().UTC().Add(s.paymentExpiry)
	kode := generateOrderCode()

	order, err := s.repo.CheckoutAtomic(ctx, CheckoutDBParams{
		Kode:         kode,
		PembeliID:    actor.UserID,
		AlamatKirim:  alamatJSON,
		Kurir:        kurir,
		Layanan:      layanan,
		EstimasiHari: estimasiHari,
		OpsiPacking:  opsiPacking,
		BiayaPacking: biayaPacking,
		Ongkir:       ongkir,
		FeePlatform:  PlatformFeeRate,
		ExpiresAt:    expiresAt,
		Items:        req.Items,
	})
	if err != nil {
		return CheckoutResponse{}, err
	}
	if sellerID != "" {
		if err := s.repo.SetOrderSeller(ctx, order.ID, sellerID, namaToko); err != nil {
			log.Printf("pesanan.Checkout SetOrderSeller failed (order=%s, seller=%s): %v", order.ID, sellerID, err)
			if cancelErr := s.repo.CancelAtomic(ctx, order.ID, actor.UserID); cancelErr != nil {
				log.Printf("pesanan.Checkout rollback cancel failed (order=%s): %v", order.ID, cancelErr)
			}
			return CheckoutResponse{}, fmt.Errorf("tetapkan penjual pesanan: %w", err)
		}
		order.PenjualID = sellerID
		order.NamaToko = namaToko
	}

	payment, err := s.paymentService.CreatePayment(ctx, pembayaran.CreateTransactionInput{
		PesananID: order.ID,
		OrderCode: order.Kode,
		Amount:    order.Total,
		Metode:    metodePembayaran,
		Customer: pembayaran.CustomerInfo{
			Name:  actor.Name,
			Email: actor.Email,
			Phone: actor.Phone,
		},
	})
	if err != nil {
		// Kembalikan stok bila pembuatan transaksi gateway gagal.
		if cancelErr := s.repo.CancelAtomic(ctx, order.ID, actor.UserID); cancelErr != nil {
			log.Printf("pesanan.Checkout rollback cancel failed after payment error (order=%s): %v", order.ID, cancelErr)
		}
		return CheckoutResponse{}, fmt.Errorf("buat transaksi pembayaran: %w", err)
	}

	s.notify(
		ctx,
		actor.UserID,
		"transaksi",
		"Selesaikan pembayaran "+order.Kode,
		"Pesanan Anda menunggu pembayaran sebelum batas waktu berakhir.",
		order.ID,
		"/pembayaran/"+order.ID,
	)
	if sellerID != "" {
		s.notify(
			ctx,
			sellerID,
			"transaksi",
			"Pesanan baru "+order.Kode+" masuk",
			"Pembeli "+req.AlamatKirim.Penerima+" membuat pesanan baru di toko Anda.",
			order.ID,
			"/pesanan/"+order.ID,
		)
	}

	return CheckoutResponse{
		Order:      order,
		PaymentURL: payment.PaymentURL,
		Referensi:  payment.Referensi,
	}, nil
}

func (s *Service) ListOrders(ctx context.Context, actor UserActor, scope string) ([]Order, error) {
	if scope == "toko" {
		if actor.Role != "penjual" {
			return nil, ErrForbidden
		}
		return s.repo.ListBySeller(ctx, actor.UserID)
	}
	return s.repo.ListByBuyer(ctx, actor.UserID)
}

func isOrderSeller(order Order, actor UserActor) bool {
	return actor.Role == "penjual" && order.PenjualID != "" && order.PenjualID == actor.UserID
}

func (s *Service) GetOrder(ctx context.Context, actor UserActor, orderID string) (Order, error) {
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return Order{}, err
	}
	isBuyer := order.PembeliID == actor.UserID
	if !isBuyer && !isOrderSeller(order, actor) {
		return Order{}, ErrForbidden
	}
	return order, nil
}

func (s *Service) CancelOrder(ctx context.Context, actor UserActor, orderID string) error {
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return err
	}
	if order.PembeliID != actor.UserID {
		return ErrForbidden
	}
	if order.Status != StatusMenungguBayar {
		return ErrInvalidState
	}
	if err := s.repo.CancelAtomic(ctx, orderID, actor.UserID); err != nil {
		return err
	}
	s.notify(ctx, order.PembeliID, "transaksi", "Pesanan "+order.Kode+" dibatalkan", "Pesanan Anda telah dibatalkan dan stok dikembalikan.", order.ID, "/pesanan/"+order.ID)
	if order.PenjualID != "" {
		s.notify(ctx, order.PenjualID, "transaksi", "Pesanan "+order.Kode+" dibatalkan pembeli", "Pesanan telah dibatalkan sebelum pembayaran diselesaikan.", order.ID, "/pesanan/"+order.ID)
	}
	return nil
}

func (s *Service) ProcessOrder(ctx context.Context, actor UserActor, orderID string) (Order, error) {
	if actor.Role != "penjual" {
		return Order{}, ErrForbidden
	}
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return Order{}, err
	}
	if !isOrderSeller(order, actor) {
		return Order{}, ErrForbidden
	}
	if order.Status != StatusDibayar {
		return Order{}, ErrInvalidState
	}
	updated, err := s.repo.UpdateStatus(ctx, orderID, StatusDiproses, nil)
	if err != nil {
		return Order{}, err
	}
	s.notify(ctx, updated.PembeliID, "transaksi", "Pesanan "+updated.Kode+" sedang disiapkan", "Penjual sedang mengemas tanaman Anda dengan aman.", updated.ID, "/pesanan/"+updated.ID)
	return updated, nil
}

func (s *Service) InputResi(ctx context.Context, actor UserActor, orderID, noResi string) (Order, error) {
	if actor.Role != "penjual" {
		return Order{}, ErrForbidden
	}
	noResi = strings.TrimSpace(noResi)
	if noResi == "" {
		return Order{}, fmt.Errorf("%w: nomor resi wajib diisi", ErrValidation)
	}
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return Order{}, err
	}
	if !isOrderSeller(order, actor) {
		return Order{}, ErrForbidden
	}
	if order.Status != StatusDiproses && order.Status != StatusDibayar {
		return Order{}, ErrInvalidState
	}
	updated, err := s.repo.UpdateStatus(ctx, orderID, StatusDikirim, map[string]any{"no_resi": noResi})
	if err != nil {
		return Order{}, err
	}
	s.notify(ctx, updated.PembeliID, "transaksi", "Pesanan "+updated.Kode+" telah dikirim", "Kurir telah menerima paket dengan resi "+noResi+".", updated.ID, "/pesanan/"+updated.ID)
	return updated, nil
}

func (s *Service) CompleteOrder(ctx context.Context, actor UserActor, orderID string) (Order, error) {
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return Order{}, err
	}
	isBuyer := order.PembeliID == actor.UserID
	isSelfPickup := strings.EqualFold(order.Kurir, KurirAmbilSendiri)
	canCompletePickup := isSelfPickup && (order.Status == StatusDibayar || order.Status == StatusDiproses)

	if !isBuyer && !(isOrderSeller(order, actor) && canCompletePickup) {
		return Order{}, ErrForbidden
	}
	if order.Status != StatusDikirim && !canCompletePickup {
		return Order{}, ErrInvalidState
	}
	updated, err := s.repo.UpdateStatus(ctx, orderID, StatusSelesai, nil)
	if err != nil {
		return Order{}, err
	}
	s.notify(ctx, updated.PembeliID, "transaksi", "Pesanan "+updated.Kode+" selesai", "Terima kasih telah berbelanja di PlantLog.", updated.ID, "/pesanan/"+updated.ID)
	if updated.PenjualID != "" {
		s.notify(ctx, updated.PenjualID, "transaksi", "Pesanan "+updated.Kode+" telah selesai", "Pembeli telah menyelesaikan pesanan. Dana penjualan tercatat di dompet toko.", updated.ID, "/pesanan/"+updated.ID)
	}
	return updated, nil
}

// ConfirmPayment allows a seller to confirm payment received (tunai, tf, or qris).
func (s *Service) ConfirmPayment(ctx context.Context, actor UserActor, orderID string) (Order, error) {
	if actor.Role != "penjual" {
		return Order{}, ErrForbidden
	}
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return Order{}, err
	}
	if !isOrderSeller(order, actor) {
		return Order{}, ErrForbidden
	}
	if order.Status == StatusDibayar || order.Status == StatusDiproses || order.Status == StatusDikirim || order.Status == StatusSelesai {
		return order, nil
	}
	if order.Status != StatusMenungguBayar {
		return Order{}, ErrInvalidState
	}
	if _, err := s.paymentService.ConfirmManualPayment(ctx, orderID); err != nil {
		return Order{}, err
	}
	return s.repo.FindByID(ctx, orderID)
}

func (s *Service) SubmitClaim(ctx context.Context, actor UserActor, orderID string, req ClaimRequest) (WarrantyClaim, error) {
	req.Catatan = strings.TrimSpace(req.Catatan)
	req.FotoBukti = strings.TrimSpace(req.FotoBukti)
	if req.Catatan == "" || req.FotoBukti == "" {
		return WarrantyClaim{}, fmt.Errorf("%w: catatan dan foto bukti wajib diisi", ErrValidation)
	}

	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return WarrantyClaim{}, err
	}
	if order.PembeliID != actor.UserID {
		return WarrantyClaim{}, ErrForbidden
	}
	if order.Status != StatusDikirim && order.Status != StatusSelesai {
		return WarrantyClaim{}, ErrInvalidState
	}
	hasClaim, err := s.repo.HasClaim(ctx, orderID)
	if err != nil {
		return WarrantyClaim{}, err
	}
	if hasClaim {
		return WarrantyClaim{}, fmt.Errorf("%w: pesanan ini sudah memiliki klaim garansi", ErrInvalidState)
	}

	createdClaim, err := s.repo.CreateClaim(ctx, WarrantyClaim{
		PesananID: orderID,
		PembeliID: actor.UserID,
		Catatan:   req.Catatan,
		FotoBukti: req.FotoBukti,
		Status:    "diajukan",
	})
	if err != nil {
		return WarrantyClaim{}, err
	}
	if order.PenjualID != "" {
		s.notify(ctx, order.PenjualID, "transaksi", "Klaim garansi pesanan "+order.Kode, "Pembeli mengajukan klaim garansi. Silakan tinjau bukti pada rincian pesanan.", order.ID, "/pesanan/"+order.ID)
	}
	return createdClaim, nil
}

// MarkOrderPaid implements pembayaran.OrderStatusUpdater.
func (s *Service) MarkOrderPaid(ctx context.Context, orderID string) error {
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return err
	}
	if order.Status == StatusDibayar || order.Status == StatusDiproses || order.Status == StatusDikirim || order.Status == StatusSelesai {
		return nil
	}
	if _, err := s.repo.UpdateStatus(ctx, orderID, StatusDibayar, nil); err != nil {
		return err
	}
	s.notify(ctx, order.PembeliID, "transaksi", "Pembayaran "+order.Kode+" diterima", "Pembayaran Anda terkonfirmasi. Penjual akan segera menyiapkan pesanan.", order.ID, "/pesanan/"+order.ID)
	if order.PenjualID != "" {
		s.notify(ctx, order.PenjualID, "transaksi", "Pesanan "+order.Kode+" sudah dibayar", "Pembayaran telah diterima. Silakan proses pesanan dari toko Anda.", order.ID, "/pesanan/"+order.ID)
	}
	return nil
}

func (s *Service) ReleaseExpiredOrders(ctx context.Context) error {
	_, err := s.repo.ReleaseExpired(ctx)
	return err
}

func generateOrderCode() string {
	var raw [3]byte
	_, _ = rand.Read(raw[:])
	return fmt.Sprintf("PL-%s-%s", time.Now().UTC().Format("20060102"), strings.ToUpper(hex.EncodeToString(raw[:])))
}

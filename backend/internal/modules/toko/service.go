package toko

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"

	"plantlog/backend/internal/modules/pesanan"
)

var (
	ErrValidation = errors.New("data toko tidak valid")
	ErrForbidden  = errors.New("hanya penjual yang dapat mengubah pengaturan toko")
)

type Service struct {
	repo     Repository
	payoutMu sync.Mutex
}

func NewService(repo Repository) *Service {
	return &Service{repo: repo}
}

func defaultProfile() Profile {
	return Profile{
		NamaToko:          "PlantLog Nursery",
		AlamatToko:        "Jl. Cempaka No. 14",
		NoHP:              "0812-3456-7890",
		JamBuka:           "08:00 - 17:00 WIB",
		RekeningBank:      "BCA 1234567890 a.n. PlantLog Nursery",
		QRISInfo:          "PlantLog Nursery QRIS",
		AktifAmbilSendiri: true,
		CatatanPickup:     "Tunjukkan kode pesanan saat mengambil tanaman di kasir.",
		KurirAktif:        []string{"jne", "sicepat", "jnt"},
		PackingAktif:      []string{"standar", "kardus", "kayu"},
		EstimasiProses:    "1-2 hari kerja",
	}
}

func (s *Service) GetProfile(ctx context.Context) (Profile, error) {
	profile, err := s.repo.GetPrimary(ctx)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return defaultProfile(), nil
		}
		return Profile{}, err
	}
	return profile, nil
}

func (s *Service) GetMyProfile(ctx context.Context, actor pesanan.UserActor) (Profile, error) {
	return s.repo.GetByOwner(ctx, actor.UserID)
}

func (s *Service) GetPublicByOwner(ctx context.Context, ownerID string) (Profile, error) {
	return s.repo.GetByOwner(ctx, ownerID)
}

func (s *Service) SearchStores(ctx context.Context, search string) ([]Profile, error) {
	return s.repo.ListPublic(ctx, strings.TrimSpace(search))
}

func buildStoreProfile(ownerID string, req UpdateRequest) (Profile, error) {
	nama := strings.TrimSpace(req.NamaToko)
	alamat := strings.TrimSpace(req.AlamatToko)
	noHP := strings.TrimSpace(req.NoHP)
	if nama == "" || alamat == "" || noHP == "" {
		return Profile{}, fmt.Errorf("%w: nama toko, alamat, dan nomor HP wajib diisi", ErrValidation)
	}

	kurir := req.KurirAktif
	if len(kurir) == 0 {
		kurir = []string{"jne", "sicepat", "jnt"}
	}
	packing := req.PackingAktif
	if len(packing) == 0 {
		packing = []string{"standar", "kardus", "kayu"}
	}
	estimasi := strings.TrimSpace(req.EstimasiProses)
	if estimasi == "" {
		estimasi = "1-2 hari kerja"
	}

	return Profile{
		PemilikID:         ownerID,
		NamaToko:          nama,
		FotoToko:          strings.TrimSpace(req.FotoToko),
		AlamatToko:        alamat,
		NoHP:              noHP,
		JamBuka:           strings.TrimSpace(req.JamBuka),
		RekeningBank:      strings.TrimSpace(req.RekeningBank),
		QRISInfo:          strings.TrimSpace(req.QRISInfo),
		AktifAmbilSendiri: req.AktifAmbilSendiri,
		CatatanPickup:     strings.TrimSpace(req.CatatanPickup),
		KurirAktif:        kurir,
		PackingAktif:      packing,
		EstimasiProses:    estimasi,
	}, nil
}

func (s *Service) OpenStore(ctx context.Context, actor pesanan.UserActor, req UpdateRequest) (Profile, error) {
	input, err := buildStoreProfile(actor.UserID, req)
	if err != nil {
		return Profile{}, err
	}

	profile, err := s.repo.Upsert(ctx, input)
	if err != nil {
		return Profile{}, err
	}
	if err := s.repo.PromoteUserToSeller(ctx, actor.UserID); err != nil {
		return Profile{}, fmt.Errorf("promosikan peran penjual: %w", err)
	}
	return profile, nil
}

func (s *Service) UpdateProfile(ctx context.Context, actor pesanan.UserActor, req UpdateRequest) (Profile, error) {
	if actor.Role != "penjual" {
		if _, err := s.repo.GetByOwner(ctx, actor.UserID); err != nil {
			return Profile{}, ErrForbidden
		}
	}
	input, err := buildStoreProfile(actor.UserID, req)
	if err != nil {
		return Profile{}, err
	}

	return s.repo.Upsert(ctx, input)
}

func (s *Service) ListPayouts(ctx context.Context, actor pesanan.UserActor) ([]PayoutEntry, error) {
	if actor.Role != "penjual" {
		return nil, ErrForbidden
	}
	return s.repo.ListPayouts(ctx, actor.UserID)
}

func (s *Service) WithdrawBalance(ctx context.Context, actor pesanan.UserActor, req PayoutRequest) (PayoutEntry, error) {
	if actor.Role != "penjual" {
		return PayoutEntry{}, ErrForbidden
	}
	if req.Jumlah < 10000 {
		return PayoutEntry{}, fmt.Errorf("%w: nominal penarikan minimal Rp 10.000", ErrValidation)
	}
	target := strings.TrimSpace(req.TujuanRekening)
	if target == "" {
		target = "Rekening Toko"
	}

	s.payoutMu.Lock()
	defer s.payoutMu.Unlock()

	settled, err := s.repo.GetSettledRevenue(ctx, actor.UserID)
	if err != nil {
		return PayoutEntry{}, err
	}
	existing, err := s.repo.ListPayouts(ctx, actor.UserID)
	if err != nil {
		return PayoutEntry{}, err
	}
	var withdrawn float64
	for _, item := range existing {
		withdrawn += item.Jumlah
	}
	available := settled - withdrawn
	if req.Jumlah > available {
		return PayoutEntry{}, fmt.Errorf("%w: nominal penarikan melebihi saldo selesai yang tersedia (%.0f)", ErrValidation, available)
	}

	return s.repo.CreatePayout(ctx, actor.UserID, req.Jumlah, target)
}

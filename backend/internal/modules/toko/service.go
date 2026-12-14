package toko

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"plantlog/backend/internal/modules/pesanan"
)

var (
	ErrValidation = errors.New("data toko tidak valid")
	ErrForbidden  = errors.New("hanya penjual yang dapat mengubah pengaturan toko")
)

type Service struct {
	repo Repository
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

func (s *Service) UpdateProfile(ctx context.Context, actor pesanan.UserActor, req UpdateRequest) (Profile, error) {
	if actor.Role != "penjual" {
		return Profile{}, ErrForbidden
	}
	nama := strings.TrimSpace(req.NamaToko)
	alamat := strings.TrimSpace(req.AlamatToko)
	noHP := strings.TrimSpace(req.NoHP)
	if nama == "" || alamat == "" || noHP == "" {
		return Profile{}, fmt.Errorf("%w: nama toko, alamat, dan nomor HP wajib diisi", ErrValidation)
	}

	return s.repo.Upsert(ctx, Profile{
		PemilikID:         actor.UserID,
		NamaToko:          nama,
		AlamatToko:        alamat,
		NoHP:              noHP,
		JamBuka:           strings.TrimSpace(req.JamBuka),
		RekeningBank:      strings.TrimSpace(req.RekeningBank),
		QRISInfo:          strings.TrimSpace(req.QRISInfo),
		AktifAmbilSendiri: req.AktifAmbilSendiri,
		CatatanPickup:     strings.TrimSpace(req.CatatanPickup),
	})
}

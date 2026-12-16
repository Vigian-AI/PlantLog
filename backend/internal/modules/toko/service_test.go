package toko

import (
	"context"
	"errors"
	"testing"

	"plantlog/backend/internal/modules/pesanan"
)

type stubRepo struct {
	profile    *Profile
	promoteErr error
}

func (s *stubRepo) GetPrimary(_ context.Context) (Profile, error) {
	if s.profile == nil {
		return Profile{}, ErrNotFound
	}
	return *s.profile, nil
}

func (s *stubRepo) GetByOwner(_ context.Context, ownerID string) (Profile, error) {
	if s.profile == nil || s.profile.PemilikID != ownerID {
		return Profile{}, ErrNotFound
	}
	return *s.profile, nil
}

func (s *stubRepo) ListPublic(_ context.Context, _ string) ([]Profile, error) {
	if s.profile == nil {
		return []Profile{}, nil
	}
	return []Profile{*s.profile}, nil
}

func (s *stubRepo) PromoteUserToSeller(_ context.Context, _ string) error {
	return s.promoteErr
}

func (s *stubRepo) Upsert(_ context.Context, profile Profile) (Profile, error) {
	profile.ID = "toko-1"
	s.profile = &profile
	return profile, nil
}

func TestTokoProfileDefaultsAndUpdateGuard(t *testing.T) {
	svc := NewService(&stubRepo{})

	def, err := svc.GetProfile(context.Background())
	if err != nil {
		t.Fatalf("expected default profile, got %v", err)
	}
	if def.NamaToko == "" || !def.AktifAmbilSendiri {
		t.Fatalf("unexpected default profile: %+v", def)
	}

	buyer := pesanan.UserActor{UserID: "b-1", Role: "pembeli"}
	if _, err := svc.UpdateProfile(context.Background(), buyer, UpdateRequest{
		NamaToko:   "Hack",
		AlamatToko: "Jl. X",
		NoHP:       "081",
	}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for buyer, got %v", err)
	}

	seller := pesanan.UserActor{UserID: "s-1", Role: "penjual"}
	updated, err := svc.UpdateProfile(context.Background(), seller, UpdateRequest{
		NamaToko:          "Kebun Cempaka",
		AlamatToko:        "Jl. Cempaka 14",
		NoHP:              "08123456789",
		JamBuka:           "08:00 - 18:00",
		RekeningBank:      "Mandiri 99887766",
		QRISInfo:          "Kebun Cempaka QRIS",
		AktifAmbilSendiri: true,
		CatatanPickup:     "Siap diambil di meja kasir",
	})
	if err != nil {
		t.Fatalf("expected seller update to succeed, got %v", err)
	}
	if updated.NamaToko != "Kebun Cempaka" {
		t.Fatalf("unexpected updated profile: %+v", updated)
	}

	// Buyer can open their own store via OpenStore
	opened, err := svc.OpenStore(context.Background(), buyer, UpdateRequest{
		NamaToko:   "Toko Pembeli",
		AlamatToko: "Jl. Melati 10",
		NoHP:       "0811111111",
	})
	if err != nil {
		t.Fatalf("expected OpenStore to succeed for buyer, got %v", err)
	}
	if opened.PemilikID != "b-1" || opened.NamaToko != "Toko Pembeli" {
		t.Fatalf("unexpected opened store: %+v", opened)
	}

	// OpenStore returns error when PromoteUserToSeller fails
	failingSvc := NewService(&stubRepo{promoteErr: errors.New("supabase patch error")})
	if _, err := failingSvc.OpenStore(context.Background(), buyer, UpdateRequest{
		NamaToko:   "Toko Gagal",
		AlamatToko: "Jl. Mawar 1",
		NoHP:       "081222222",
	}); err == nil {
		t.Fatal("expected error when PromoteUserToSeller fails")
	}
}

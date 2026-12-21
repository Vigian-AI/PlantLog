package jurnal

import (
	"context"
	"errors"
	"testing"

	"plantlog/backend/internal/modules/pesanan"
)

type stubRepo struct {
	entries           []Entry
	plantOwners       map[string]string
	updatedPlantID    string
	updatedPlantOwner string
	updatedPlantURL   string
}

func (s *stubRepo) List(_ context.Context, _, aktivitas string) ([]Entry, error) {
	if aktivitas == "" {
		return s.entries, nil
	}
	var filtered []Entry
	for _, e := range s.entries {
		if e.Aktivitas == aktivitas {
			filtered = append(filtered, e)
		}
	}
	return filtered, nil
}

func (s *stubRepo) FindByID(_ context.Context, id string) (Entry, error) {
	for _, e := range s.entries {
		if e.ID == id {
			return e, nil
		}
	}
	return Entry{}, ErrNotFound
}

func (s *stubRepo) Create(_ context.Context, entry Entry) (Entry, error) {
	entry.ID = "jurnal-1"
	s.entries = append(s.entries, entry)
	return entry, nil
}

func (s *stubRepo) Update(_ context.Context, id string, fields map[string]any) (Entry, error) {
	for i, e := range s.entries {
		if e.ID == id {
			e.Judul = fields["judul"].(string)
			e.Catatan = fields["catatan"].(string)
			e.Aktivitas = fields["aktivitas"].(string)
			s.entries[i] = e
			return e, nil
		}
	}
	return Entry{}, ErrNotFound
}

func (s *stubRepo) Delete(_ context.Context, id string) error {
	for i, e := range s.entries {
		if e.ID == id {
			s.entries = append(s.entries[:i], s.entries[i+1:]...)
			return nil
		}
	}
	return ErrNotFound
}

func (s *stubRepo) IsPlantOwnedBy(_ context.Context, tanamanID, penjualID string) (bool, error) {
	if len(s.plantOwners) == 0 {
		return true, nil
	}
	return s.plantOwners[tanamanID] == penjualID, nil
}

func (s *stubRepo) UpdatePlantPhoto(_ context.Context, tanamanID, penjualID, fotoURL string) error {
	s.updatedPlantID = tanamanID
	s.updatedPlantOwner = penjualID
	s.updatedPlantURL = fotoURL
	return nil
}

func TestJurnalCRUDAndRoleGuard(t *testing.T) {
	repo := &stubRepo{
		plantOwners: map[string]string{
			"plant-1": "s-1",
			"plant-2": "s-2",
		},
	}
	svc := NewService(repo)
	buyer := pesanan.UserActor{UserID: "u-1", Role: "pembeli"}
	seller := pesanan.UserActor{UserID: "s-1", Role: "penjual"}

	if _, err := svc.Create(context.Background(), buyer, UpsertRequest{
		Judul:   "Siram pagi",
		Catatan: "Kelembapan baik",
	}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for buyer, got %v", err)
	}

	created, err := svc.Create(context.Background(), seller, UpsertRequest{
		TanamanID:         "plant-1",
		NamaTanaman:       "Monstera Deliciosa",
		Judul:             "Pemupukan mingguan",
		Catatan:           "Diberi pupuk NPK cair 5ml",
		Aktivitas:         "pupuk",
		FotoURL:           "https://example.com/monstera-baru.jpg",
		UpdateFotoTanaman: true,
	})
	if err != nil {
		t.Fatalf("expected create to succeed, got %v", err)
	}
	if created.Aktivitas != "pupuk" {
		t.Fatalf("expected aktivitas pupuk, got %s", created.Aktivitas)
	}
	if repo.updatedPlantID != "plant-1" || repo.updatedPlantOwner != "s-1" || repo.updatedPlantURL != "https://example.com/monstera-baru.jpg" {
		t.Fatalf("expected plant photo to be updated for owner s-1, got id=%q owner=%q url=%q", repo.updatedPlantID, repo.updatedPlantOwner, repo.updatedPlantURL)
	}

	otherSeller := pesanan.UserActor{UserID: "s-2", Role: "penjual"}
	if _, err := svc.Create(context.Background(), otherSeller, UpsertRequest{
		TanamanID: "plant-1",
		Judul:     "Jurnal tanaman orang lain",
		Catatan:   "Tidak boleh lolos",
	}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden when linking another seller's plant, got %v", err)
	}
	if _, err := svc.Update(context.Background(), otherSeller, created.ID, UpsertRequest{
		Judul:     "Edit ilegal",
		Catatan:   "Bukan milik penjual ini",
		Aktivitas: "perawatan",
	}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden when another seller updates jurnal, got %v", err)
	}
	if err := svc.Delete(context.Background(), otherSeller, created.ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden when another seller deletes jurnal, got %v", err)
	}

	updated, err := svc.Update(context.Background(), seller, created.ID, UpsertRequest{
		Judul:     "Pemupukan & cek daun",
		Catatan:   "Daun baru mulai terbuka",
		Aktivitas: "perawatan",
	})
	if err != nil || updated.Aktivitas != "perawatan" {
		t.Fatalf("expected update to succeed, got %+v, err=%v", updated, err)
	}

	if err := svc.Delete(context.Background(), seller, created.ID); err != nil {
		t.Fatalf("expected delete to succeed, got %v", err)
	}
}

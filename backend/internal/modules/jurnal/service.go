package jurnal

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"plantlog/backend/internal/modules/pesanan"
)

var (
	ErrValidation = errors.New("data jurnal tidak valid")
	ErrForbidden  = errors.New("hanya penjual yang dapat mengelola jurnal toko")
)

type Service struct {
	repo Repository
}

func NewService(repo Repository) *Service {
	return &Service{repo: repo}
}

func normalizeActivity(raw string) (string, error) {
	v := strings.ToLower(strings.TrimSpace(raw))
	if v == "" {
		return "perawatan", nil
	}
	switch v {
	case "siram", "pupuk", "repotting", "perawatan", "panen", "stok":
		return v, nil
	default:
		return "", fmt.Errorf("%w: aktivitas jurnal tidak dikenali", ErrValidation)
	}
}

func (s *Service) List(ctx context.Context, tanamanID, aktivitas string) ([]Entry, error) {
	return s.repo.List(ctx, strings.TrimSpace(tanamanID), strings.TrimSpace(aktivitas))
}

func (s *Service) Create(ctx context.Context, actor pesanan.UserActor, req UpsertRequest) (Entry, error) {
	if actor.Role != "penjual" {
		return Entry{}, ErrForbidden
	}
	judul := strings.TrimSpace(req.Judul)
	catatan := strings.TrimSpace(req.Catatan)
	if judul == "" || catatan == "" {
		return Entry{}, fmt.Errorf("%w: judul dan catatan wajib diisi", ErrValidation)
	}
	aktivitas, err := normalizeActivity(req.Aktivitas)
	if err != nil {
		return Entry{}, err
	}

	tanamanID := strings.TrimSpace(req.TanamanID)
	if tanamanID != "" {
		owned, err := s.repo.IsPlantOwnedBy(ctx, tanamanID, actor.UserID)
		if err != nil {
			return Entry{}, err
		}
		if !owned {
			return Entry{}, ErrForbidden
		}
	}
	fotoURL := strings.TrimSpace(req.FotoURL)

	entry, err := s.repo.Create(ctx, Entry{
		TanamanID:   tanamanID,
		NamaTanaman: strings.TrimSpace(req.NamaTanaman),
		PenulisID:   actor.UserID,
		Judul:       judul,
		Catatan:     catatan,
		Aktivitas:   aktivitas,
		FotoURL:     fotoURL,
		DicatatPada: time.Now().UTC(),
	})
	if err != nil {
		return Entry{}, err
	}
	if req.UpdateFotoTanaman && tanamanID != "" && fotoURL != "" {
		if err := s.repo.UpdatePlantPhoto(ctx, tanamanID, actor.UserID, fotoURL); err != nil {
			return Entry{}, err
		}
	}
	return entry, nil
}

func (s *Service) Update(ctx context.Context, actor pesanan.UserActor, id string, req UpsertRequest) (Entry, error) {
	if actor.Role != "penjual" {
		return Entry{}, ErrForbidden
	}
	judul := strings.TrimSpace(req.Judul)
	catatan := strings.TrimSpace(req.Catatan)
	if judul == "" || catatan == "" {
		return Entry{}, fmt.Errorf("%w: judul dan catatan wajib diisi", ErrValidation)
	}
	aktivitas, err := normalizeActivity(req.Aktivitas)
	if err != nil {
		return Entry{}, err
	}
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return Entry{}, err
	}
	if existing.PenulisID == "" || existing.PenulisID != actor.UserID {
		return Entry{}, ErrForbidden
	}
	if tid := strings.TrimSpace(req.TanamanID); tid != "" {
		owned, err := s.repo.IsPlantOwnedBy(ctx, tid, actor.UserID)
		if err != nil {
			return Entry{}, err
		}
		if !owned {
			return Entry{}, ErrForbidden
		}
	}

	fields := map[string]any{
		"judul":        judul,
		"catatan":      catatan,
		"aktivitas":    aktivitas,
		"nama_tanaman": strings.TrimSpace(req.NamaTanaman),
		"foto_url":     strings.TrimSpace(req.FotoURL),
	}
	if tid := strings.TrimSpace(req.TanamanID); tid != "" {
		fields["tanaman_id"] = tid
	} else {
		fields["tanaman_id"] = nil
	}
	return s.repo.Update(ctx, id, fields)
}

func (s *Service) Delete(ctx context.Context, actor pesanan.UserActor, id string) error {
	if actor.Role != "penjual" {
		return ErrForbidden
	}
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return err
	}
	if existing.PenulisID == "" || existing.PenulisID != actor.UserID {
		return ErrForbidden
	}
	return s.repo.Delete(ctx, id)
}

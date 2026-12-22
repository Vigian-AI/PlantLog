package auth

import (
	"context"
	"strings"
)

type Service struct {
	repo Repository
}

func NewService(repo Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) GetMe(ctx context.Context, identity Identity) (Profile, error) {
	profile, err := s.repo.GetByID(ctx, identity.UserID)
	if err != nil {
		return Profile{}, err
	}
	profile.Email = identity.Email
	return profile, nil
}

func (s *Service) UpdateMe(ctx context.Context, identity Identity, input UpdateProfileInput) (Profile, error) {
	fields := make(map[string]string)

	input.Nama = strings.TrimSpace(input.Nama)
	if input.Nama == "" {
		fields["nama"] = "Nama wajib diisi"
	} else if len([]rune(input.Nama)) > 100 {
		fields["nama"] = "Nama maksimal 100 karakter"
	}

	if input.NoHP != nil {
		trimmed := strings.TrimSpace(*input.NoHP)
		if trimmed == "" {
			input.NoHP = nil
		} else {
			if len([]rune(trimmed)) < 6 || len([]rune(trimmed)) > 25 {
				fields["no_hp"] = "Nomor HP harus 6 sampai 25 karakter"
			}
			input.NoHP = &trimmed
		}
	}

	if input.FotoProfil != nil {
		trimmed := strings.TrimSpace(*input.FotoProfil)
		if trimmed == "" {
			input.FotoProfil = nil
		} else {
			input.FotoProfil = &trimmed
		}
	}

	if len(fields) > 0 {
		return Profile{}, &ValidationError{
			Message: "Data profil tidak valid",
			Fields:  fields,
		}
	}

	profile, err := s.repo.Update(ctx, identity.UserID, input)
	if err != nil {
		return Profile{}, err
	}
	profile.Email = identity.Email
	return profile, nil
}

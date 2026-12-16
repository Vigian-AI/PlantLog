package alamat

import (
	"context"
	"strings"

	"github.com/google/uuid"

	"plantlog/backend/internal/modules/auth"
)

type Service struct {
	repo Repository
}

func NewService(repo Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) List(ctx context.Context, identity auth.Identity, onlyToko *bool) ([]Alamat, error) {
	return s.repo.ListByUser(ctx, identity.UserID, onlyToko)
}

func (s *Service) GetByID(ctx context.Context, identity auth.Identity, id string) (Alamat, error) {
	if _, err := uuid.Parse(id); err != nil {
		return Alamat{}, ErrNotFound
	}
	return s.repo.GetByID(ctx, id, identity.UserID)
}

func (s *Service) GetStoreAddress(ctx context.Context) (Alamat, error) {
	return s.repo.GetStoreAddress(ctx)
}

func (s *Service) Create(ctx context.Context, identity auth.Identity, input AlamatInput) (Alamat, error) {
	if input.IsToko && identity.Role != auth.RolePenjual {
		return Alamat{}, ErrForbidden
	}
	cleaned, err := sanitizeAndValidate(input)
	if err != nil {
		return Alamat{}, err
	}
	return s.repo.Create(ctx, identity.UserID, cleaned)
}

func (s *Service) Update(ctx context.Context, identity auth.Identity, id string, input AlamatInput) (Alamat, error) {
	if _, err := uuid.Parse(id); err != nil {
		return Alamat{}, ErrNotFound
	}
	if input.IsToko && identity.Role != auth.RolePenjual {
		return Alamat{}, ErrForbidden
	}

	cleaned, err := sanitizeAndValidate(input)
	if err != nil {
		return Alamat{}, err
	}
	return s.repo.Update(ctx, id, identity.UserID, cleaned)
}

func (s *Service) Delete(ctx context.Context, identity auth.Identity, id string) error {
	if _, err := uuid.Parse(id); err != nil {
		return ErrNotFound
	}
	return s.repo.Delete(ctx, id, identity.UserID)
}

func sanitizeAndValidate(in AlamatInput) (AlamatInput, error) {
	fields := make(map[string]string)

	in.Label = strings.TrimSpace(in.Label)
	if in.Label == "" {
		fields["label"] = "Label alamat wajib diisi (misal: Rumah, Kantor, Toko)"
	} else if len([]rune(in.Label)) > 50 {
		fields["label"] = "Label alamat maksimal 50 karakter"
	}

	in.Penerima = strings.TrimSpace(in.Penerima)
	if in.Penerima == "" {
		fields["penerima"] = "Nama penerima wajib diisi"
	} else if len([]rune(in.Penerima)) > 100 {
		fields["penerima"] = "Nama penerima maksimal 100 karakter"
	}

	in.NoHP = strings.TrimSpace(in.NoHP)
	if len([]rune(in.NoHP)) < 6 || len([]rune(in.NoHP)) > 25 {
		fields["no_hp"] = "Nomor HP penerima harus 6 sampai 25 karakter"
	}

	in.AlamatLengkap = strings.TrimSpace(in.AlamatLengkap)
	if len([]rune(in.AlamatLengkap)) < 5 {
		fields["alamat_lengkap"] = "Alamat lengkap minimal 5 karakter"
	} else if len([]rune(in.AlamatLengkap)) > 500 {
		fields["alamat_lengkap"] = "Alamat lengkap maksimal 500 karakter"
	}

	in.Kecamatan = strings.TrimSpace(in.Kecamatan)
	if len([]rune(in.Kecamatan)) > 100 {
		fields["kecamatan"] = "Kecamatan maksimal 100 karakter"
	}

	in.Kota = strings.TrimSpace(in.Kota)
	if in.Kota == "" {
		fields["kota"] = "Kota / Kabupaten wajib diisi"
	} else if len([]rune(in.Kota)) > 100 {
		fields["kota"] = "Kota / Kabupaten maksimal 100 karakter"
	}

	in.Provinsi = strings.TrimSpace(in.Provinsi)
	if in.Provinsi == "" {
		fields["provinsi"] = "Provinsi wajib diisi"
	} else if len([]rune(in.Provinsi)) > 100 {
		fields["provinsi"] = "Provinsi maksimal 100 karakter"
	}

	in.KodePos = trimOptional(in.KodePos)
	if in.KodePos != nil && len([]rune(*in.KodePos)) > 10 {
		fields["kode_pos"] = "Kode pos maksimal 10 karakter"
	}

	in.AreaID = trimOptional(in.AreaID)
	if in.AreaID != nil && len([]rune(*in.AreaID)) > 100 {
		fields["area_id"] = "Area ID maksimal 100 karakter"
	}

	if in.Latitude != nil && (*in.Latitude < -90 || *in.Latitude > 90) {
		fields["latitude"] = "Latitude harus berada antara -90 dan 90"
	}
	if in.Longitude != nil && (*in.Longitude < -180 || *in.Longitude > 180) {
		fields["longitude"] = "Longitude harus berada antara -180 dan 180"
	}

	if len(fields) > 0 {
		return AlamatInput{}, &ValidationError{
			Message: "Data alamat tidak valid",
			Fields:  fields,
		}
	}
	return in, nil
}

func trimOptional(v *string) *string {
	if v == nil {
		return nil
	}
	trimmed := strings.TrimSpace(*v)
	if trimmed == "" {
		return nil
	}
	return &trimmed
}

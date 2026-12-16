package alamat

import (
	"errors"
	"time"
)

var (
	ErrNotFound  = errors.New("alamat tidak ditemukan")
	ErrForbidden = errors.New("anda tidak memiliki izin mengakses alamat ini")
)

// Alamat maps to public.alamat in Supabase PostgreSQL.
type Alamat struct {
	ID            string    `json:"id"`
	UserID        string    `json:"user_id"`
	Label         string    `json:"label"`
	Penerima      string    `json:"penerima"`
	NoHP          string    `json:"no_hp"`
	AlamatLengkap string    `json:"alamat_lengkap"`
	Kecamatan     string    `json:"kecamatan,omitempty"`
	Kota          string    `json:"kota"`
	Provinsi      string    `json:"provinsi"`
	KodePos       *string   `json:"kode_pos"`
	AreaID        *string   `json:"area_id"`
	Latitude      *float64  `json:"latitude"`
	Longitude     *float64  `json:"longitude"`
	IsToko        bool      `json:"is_toko"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// AlamatInput is the request payload for creating or updating an address.
type AlamatInput struct {
	Label         string   `json:"label"`
	Penerima      string   `json:"penerima"`
	NoHP          string   `json:"no_hp"`
	AlamatLengkap string   `json:"alamat_lengkap"`
	Kecamatan     string   `json:"kecamatan,omitempty"`
	Kota          string   `json:"kota"`
	Provinsi      string   `json:"provinsi"`
	KodePos       *string  `json:"kode_pos"`
	AreaID        *string  `json:"area_id"`
	Latitude      *float64 `json:"latitude"`
	Longitude     *float64 `json:"longitude"`
	IsToko        bool     `json:"is_toko"`
}

type ValidationError struct {
	Message string
	Fields  map[string]string
}

func (e *ValidationError) Error() string {
	return e.Message
}

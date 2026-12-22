package auth

import (
	"errors"
	"time"
)

const (
	RolePembeli = "pembeli"
	RolePenjual = "penjual"
)

var (
	ErrProfileNotFound = errors.New("profil pengguna tidak ditemukan")
	ErrValidation      = errors.New("data profil tidak valid")
)

// Identity represents the verified authenticated user stored in request context.
type Identity struct {
	UserID string
	Email  string
	Role   string
}

// Profile maps to public.profiles in Supabase PostgreSQL.
type Profile struct {
	ID         string    `json:"id"`
	Email      string    `json:"email,omitempty"`
	Nama       string    `json:"nama"`
	NoHP       *string   `json:"no_hp"`
	FotoProfil *string   `json:"foto_profil"`
	Peran      string    `json:"peran"`
	CreatedAt  time.Time `json:"created_at"`
}

// UpdateProfileInput is the request body for PUT /api/v1/me.
type UpdateProfileInput struct {
	Nama       string  `json:"nama"`
	NoHP       *string `json:"no_hp"`
	FotoProfil *string `json:"foto_profil"`
}

// ValidationError carries field-level validation issues.
type ValidationError struct {
	Message string
	Fields  map[string]string
}

func (e *ValidationError) Error() string {
	return e.Message
}

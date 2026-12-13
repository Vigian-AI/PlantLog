package auth

import (
	"errors"
	"net/http"

	"plantlog/backend/internal/platform/httpx"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) GetMe(w http.ResponseWriter, r *http.Request) {
	identity, ok := IdentityFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}

	profile, err := h.service.GetMe(r.Context(), identity)
	if errors.Is(err, ErrProfileNotFound) {
		httpx.WriteError(w, http.StatusNotFound, "Profil pengguna tidak ditemukan")
		return
	}
	if err != nil {
		httpx.WriteError(w, http.StatusBadGateway, "Gagal mengambil profil pengguna")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, profile, nil)
}

func (h *Handler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	identity, ok := IdentityFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}

	var input UpdateProfileInput
	if err := httpx.DecodeJSON(w, r, &input, 1<<20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Data profil harus berupa JSON yang valid")
		return
	}

	profile, err := h.service.UpdateMe(r.Context(), identity, input)
	if err != nil {
		var valErr *ValidationError
		if errors.As(err, &valErr) {
			httpx.WriteValidationError(w, valErr.Message, valErr.Fields)
			return
		}
		if errors.Is(err, ErrProfileNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "Profil pengguna tidak ditemukan")
			return
		}
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memperbarui profil pengguna")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, profile, nil)
}

package alamat

import (
	"errors"
	"net/http"
	"strconv"

	"plantlog/backend/internal/modules/auth"
	"plantlog/backend/internal/platform/httpx"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	identity, ok := auth.IdentityFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}

	var onlyToko *bool
	if raw := r.URL.Query().Get("is_toko"); raw != "" {
		parsed, err := strconv.ParseBool(raw)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, "Parameter is_toko harus true atau false")
			return
		}
		onlyToko = &parsed
	}

	items, err := h.service.List(r.Context(), identity, onlyToko)
	if err != nil {
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memuat daftar alamat")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, items, nil)
}

func (h *Handler) Get(w http.ResponseWriter, r *http.Request) {
	identity, ok := auth.IdentityFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}

	item, err := h.service.GetByID(r.Context(), identity, r.PathValue("id"))
	if err != nil {
		handleServiceError(w, err, "Gagal mengambil detail alamat")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, item, nil)
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	identity, ok := auth.IdentityFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}

	var input AlamatInput
	if err := httpx.DecodeJSON(w, r, &input, 1<<20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Data alamat harus berupa JSON yang valid")
		return
	}

	created, err := h.service.Create(r.Context(), identity, input)
	if err != nil {
		handleServiceError(w, err, "Gagal menyimpan alamat")
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, created, nil)
}

func (h *Handler) Update(w http.ResponseWriter, r *http.Request) {
	identity, ok := auth.IdentityFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}

	var input AlamatInput
	if err := httpx.DecodeJSON(w, r, &input, 1<<20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Data alamat harus berupa JSON yang valid")
		return
	}

	updated, err := h.service.Update(r.Context(), identity, r.PathValue("id"), input)
	if err != nil {
		handleServiceError(w, err, "Gagal memperbarui alamat")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, updated, nil)
}

func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	identity, ok := auth.IdentityFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}

	if err := h.service.Delete(r.Context(), identity, r.PathValue("id")); err != nil {
		handleServiceError(w, err, "Gagal menghapus alamat")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"deleted": true}, nil)
}

func handleServiceError(w http.ResponseWriter, err error, fallback string) {
	var valErr *ValidationError
	if errors.As(err, &valErr) {
		httpx.WriteValidationError(w, valErr.Message, valErr.Fields)
		return
	}
	if errors.Is(err, ErrForbidden) {
		httpx.WriteError(w, http.StatusForbidden, "Akses ditolak: alamat toko khusus penjual atau bukan milik Anda")
		return
	}
	if errors.Is(err, ErrNotFound) {
		httpx.WriteError(w, http.StatusNotFound, "Alamat tidak ditemukan")
		return
	}
	httpx.WriteError(w, http.StatusBadGateway, fallback)
}

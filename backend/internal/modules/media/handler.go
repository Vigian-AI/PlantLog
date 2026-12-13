package media

import (
	"errors"
	"io"
	"net/http"

	"plantlog/backend/internal/modules/auth"
	"plantlog/backend/internal/platform/httpx"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) Upload(w http.ResponseWriter, r *http.Request) {
	identity, ok := auth.IdentityFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}

	// Allow slightly more than 5 MB for multipart boundaries & metadata headers.
	r.Body = http.MaxBytesReader(w, r.Body, MaxUploadSizeBytes+(512<<10))
	if err := r.ParseMultipartForm(MaxUploadSizeBytes); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			httpx.WriteError(w, http.StatusRequestEntityTooLarge, ErrFileTooLarge.Error())
			return
		}
		httpx.WriteError(w, http.StatusBadRequest, "Request harus berupa multipart/form-data dengan field 'file'")
		return
	}
	defer func() {
		if r.MultipartForm != nil {
			_ = r.MultipartForm.RemoveAll()
		}
	}()

	file, _, err := r.FormFile("file")
	if err != nil {
		file, _, err = r.FormFile("foto")
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, ErrEmptyFile.Error())
			return
		}
	}
	defer file.Close()

	// Read up to MaxUploadSizeBytes + 1 to accurately detect oversize files.
	data, err := io.ReadAll(io.LimitReader(file, MaxUploadSizeBytes+1))
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Gagal membaca file foto yang diunggah")
		return
	}

	bucket := r.FormValue("bucket")
	result, err := h.service.Upload(r.Context(), identity.UserID, bucket, data)
	if err != nil {
		switch {
		case errors.Is(err, ErrEmptyFile), errors.Is(err, ErrUnsupportedType), errors.Is(err, ErrInvalidBucket):
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
		case errors.Is(err, ErrFileTooLarge):
			httpx.WriteError(w, http.StatusRequestEntityTooLarge, err.Error())
		default:
			httpx.WriteError(w, http.StatusBadGateway, "Gagal mengunggah foto ke penyimpanan")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusCreated, result, nil)
}

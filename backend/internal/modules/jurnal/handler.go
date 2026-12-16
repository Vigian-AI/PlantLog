package jurnal

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"

	"plantlog/backend/internal/modules/pesanan"
	"plantlog/backend/internal/platform/httpx"
)

type Handler struct {
	service *Service
	auth    pesanan.ActorResolver
}

func NewHandler(service *Service, auth pesanan.ActorResolver) *Handler {
	return &Handler{service: service, auth: auth}
}

func (h *Handler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/v1/jurnal", h.list)
	mux.HandleFunc("POST /api/v1/jurnal", h.create)
	mux.HandleFunc("PUT /api/v1/jurnal/{id}", h.update)
	mux.HandleFunc("DELETE /api/v1/jurnal/{id}", h.delete)
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	entries, err := h.service.List(r.Context(), q.Get("tanaman_id"), q.Get("aktivitas"))
	if err != nil {
		log.Printf("jurnal.list error: %v", err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memuat jurnal kebun")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, entries, nil)
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	var req UpsertRequest
	if !decodeBody(w, r, &req) {
		return
	}
	entry, err := h.service.Create(r.Context(), actor, req)
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, entry, nil)
}

func (h *Handler) update(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	var req UpsertRequest
	if !decodeBody(w, r, &req) {
		return
	}
	entry, err := h.service.Update(r.Context(), actor, r.PathValue("id"), req)
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, entry, nil)
}

func (h *Handler) delete(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	if err := h.service.Delete(r.Context(), actor, r.PathValue("id")); err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"deleted": true}, nil)
}

func (h *Handler) requireActor(w http.ResponseWriter, r *http.Request) (pesanan.UserActor, bool) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return pesanan.UserActor{}, false
	}
	return actor, true
}

func decodeBody(w http.ResponseWriter, r *http.Request, target any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(target); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Format JSON tidak valid")
		return false
	}
	return true
}

func writeServiceError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ErrValidation):
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, err.Error())
	case errors.Is(err, ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, err.Error())
	default:
		log.Printf("jurnal handler upstream error: %v", err)
		httpx.WriteError(w, http.StatusBadGateway, "Permintaan jurnal gagal diproses")
	}
}

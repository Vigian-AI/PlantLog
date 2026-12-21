package notifikasi

import (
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
	mux.HandleFunc("GET /api/v1/notifikasi", h.list)
	mux.HandleFunc("PUT /api/v1/notifikasi/{id}/baca", h.markRead)
	mux.HandleFunc("PUT /api/v1/notifikasi/baca-semua", h.markAllRead)
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}
	items, err := h.service.List(r.Context(), actor.UserID)
	if err != nil {
		log.Printf("notifikasi.list error (user=%s): %v", actor.UserID, err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memuat notifikasi")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, items, nil)
}

func (h *Handler) markRead(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}
	id := r.PathValue("id")
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "ID notifikasi tidak valid")
		return
	}
	if err := h.service.MarkRead(r.Context(), actor.UserID, id); err != nil {
		log.Printf("notifikasi.markRead error (user=%s, id=%s): %v", actor.UserID, id, err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal menandai notifikasi dibaca")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"dibaca": true}, nil)
}

func (h *Handler) markAllRead(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}
	if err := h.service.MarkAllRead(r.Context(), actor.UserID); err != nil {
		log.Printf("notifikasi.markAllRead error (user=%s): %v", actor.UserID, err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal menandai semua notifikasi dibaca")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"dibaca": true}, nil)
}

package toko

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
	mux.HandleFunc("GET /api/v1/toko", h.get)
	mux.HandleFunc("GET /api/v1/toko/daftar", h.listPublic)
	mux.HandleFunc("GET /api/v1/toko/saya", h.getMine)
	mux.HandleFunc("GET /api/v1/toko/{pemilikId}", h.getByOwner)
	mux.HandleFunc("POST /api/v1/toko/buka", h.openStore)
	mux.HandleFunc("PUT /api/v1/toko", h.update)
	mux.HandleFunc("GET /api/v1/toko/penarikan", h.listPayouts)
	mux.HandleFunc("POST /api/v1/toko/penarikan", h.createPayout)
}

func (h *Handler) get(w http.ResponseWriter, r *http.Request) {
	profile, err := h.service.GetProfile(r.Context())
	if err != nil {
		log.Printf("toko.get error: %v", err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memuat profil toko")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, profile, nil)
}

func (h *Handler) listPublic(w http.ResponseWriter, r *http.Request) {
	stores, err := h.service.SearchStores(r.Context(), r.URL.Query().Get("search"))
	if err != nil {
		log.Printf("toko.listPublic error: %v", err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memuat daftar toko")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, stores, nil)
}

func (h *Handler) getMine(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}
	profile, err := h.service.GetMyProfile(r.Context(), actor)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "Anda belum membuka toko")
			return
		}
		log.Printf("toko.getMine error (user=%s): %v", actor.UserID, err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memuat profil toko Anda")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, profile, nil)
}

func (h *Handler) getByOwner(w http.ResponseWriter, r *http.Request) {
	ownerID := r.PathValue("pemilikId")
	if ownerID == "" {
		httpx.WriteError(w, http.StatusBadRequest, "ID pemilik toko tidak valid")
		return
	}
	profile, err := h.service.GetPublicByOwner(r.Context(), ownerID)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "Toko tidak ditemukan")
			return
		}
		log.Printf("toko.getByOwner error (owner=%s): %v", ownerID, err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memuat etalase toko")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, profile, nil)
}

func (h *Handler) openStore(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	var req UpdateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Format JSON tidak valid")
		return
	}
	profile, err := h.service.OpenStore(r.Context(), actor, req)
	if err != nil {
		if errors.Is(err, ErrValidation) {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		log.Printf("toko.openStore error (user=%s): %v", actor.UserID, err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal membuka toko")
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, profile, nil)
}

func (h *Handler) update(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	var req UpdateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Format JSON tidak valid")
		return
	}
	profile, err := h.service.UpdateProfile(r.Context(), actor, req)
	if err != nil {
		switch {
		case errors.Is(err, ErrValidation):
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
		case errors.Is(err, ErrForbidden):
			httpx.WriteError(w, http.StatusForbidden, err.Error())
		default:
			log.Printf("toko.update error (user=%s): %v", actor.UserID, err)
			httpx.WriteError(w, http.StatusBadGateway, "Gagal menyimpan profil toko")
		}
		return
	}
	httpx.WriteJSON(w, http.StatusOK, profile, nil)
}

func (h *Handler) listPayouts(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}
	items, err := h.service.ListPayouts(r.Context(), actor)
	if err != nil {
		if errors.Is(err, ErrForbidden) {
			httpx.WriteError(w, http.StatusForbidden, err.Error())
			return
		}
		log.Printf("toko.listPayouts error (user=%s): %v", actor.UserID, err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal memuat riwayat penarikan")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, items, nil)
}

func (h *Handler) createPayout(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	var req PayoutRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Format JSON tidak valid")
		return
	}
	created, err := h.service.WithdrawBalance(r.Context(), actor, req)
	if err != nil {
		switch {
		case errors.Is(err, ErrValidation):
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
		case errors.Is(err, ErrForbidden):
			httpx.WriteError(w, http.StatusForbidden, err.Error())
		default:
			log.Printf("toko.createPayout error (user=%s): %v", actor.UserID, err)
			httpx.WriteError(w, http.StatusBadGateway, "Gagal mencatat penarikan saldo")
		}
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, created, nil)
}

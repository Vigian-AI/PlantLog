package pesanan

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"

	"plantlog/backend/internal/platform/httpx"
)

type ActorResolver interface {
	ResolveActor(r *http.Request) (UserActor, bool)
}

type Handler struct {
	service *Service
	auth    ActorResolver
}

func NewHandler(service *Service, auth ActorResolver) *Handler {
	return &Handler{service: service, auth: auth}
}

func (h *Handler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/v1/ongkir/estimasi", h.estimateShipping)
	mux.HandleFunc("POST /api/v1/pesanan", h.checkout)
	mux.HandleFunc("GET /api/v1/pesanan", h.list)
	mux.HandleFunc("GET /api/v1/pesanan/{id}", h.get)
	mux.HandleFunc("POST /api/v1/pesanan/{id}/batal", h.cancel)
	mux.HandleFunc("POST /api/v1/pesanan/{id}/konfirmasi-bayar", h.confirmPayment)
	mux.HandleFunc("PUT /api/v1/pesanan/{id}/proses", h.process)
	mux.HandleFunc("PUT /api/v1/pesanan/{id}/resi", h.inputResi)
	mux.HandleFunc("POST /api/v1/pesanan/{id}/selesai", h.complete)
	mux.HandleFunc("POST /api/v1/pesanan/{id}/klaim", h.claim)
}

func (h *Handler) estimateShipping(w http.ResponseWriter, r *http.Request) {
	var req ShippingEstimateRequest
	if !decodeBody(w, r, &req) {
		return
	}
	options := h.service.EstimateShipping(req)
	httpx.WriteJSON(w, http.StatusOK, options, nil)
}

func (h *Handler) checkout(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	var req CheckoutRequest
	if !decodeBody(w, r, &req) {
		return
	}
	res, err := h.service.Checkout(r.Context(), actor, req)
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, res, nil)
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	scope := r.URL.Query().Get("scope")
	orders, err := h.service.ListOrders(r.Context(), actor, scope)
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, orders, nil)
}

func (h *Handler) get(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	order, err := h.service.GetOrder(r.Context(), actor, r.PathValue("id"))
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, order, nil)
}

func (h *Handler) cancel(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	if err := h.service.CancelOrder(r.Context(), actor, r.PathValue("id")); err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": StatusDibatalkan}, nil)
}

func (h *Handler) confirmPayment(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	order, err := h.service.ConfirmPayment(r.Context(), actor, r.PathValue("id"))
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, order, nil)
}

func (h *Handler) process(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	order, err := h.service.ProcessOrder(r.Context(), actor, r.PathValue("id"))
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, order, nil)
}

func (h *Handler) inputResi(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	var req InputResiRequest
	if !decodeBody(w, r, &req) {
		return
	}
	order, err := h.service.InputResi(r.Context(), actor, r.PathValue("id"), req.NoResi)
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, order, nil)
}

func (h *Handler) complete(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	order, err := h.service.CompleteOrder(r.Context(), actor, r.PathValue("id"))
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, order, nil)
}

func (h *Handler) claim(w http.ResponseWriter, r *http.Request) {
	actor, ok := h.requireActor(w, r)
	if !ok {
		return
	}
	var req ClaimRequest
	if !decodeBody(w, r, &req) {
		return
	}
	claim, err := h.service.SubmitClaim(r.Context(), actor, r.PathValue("id"), req)
	if err != nil {
		writeServiceError(w, err)
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, claim, nil)
}

func (h *Handler) requireActor(w http.ResponseWriter, r *http.Request) (UserActor, bool) {
	actor, ok := h.auth.ResolveActor(r)
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
		return UserActor{}, false
	}
	return actor, true
}

func decodeBody(w http.ResponseWriter, r *http.Request, target any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(target); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Body JSON tidak valid")
		return false
	}
	return true
}

func writeServiceError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ErrValidation):
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, ErrInsufficientStock):
		httpx.WriteError(w, http.StatusConflict, err.Error())
	case errors.Is(err, ErrInvalidState):
		httpx.WriteError(w, http.StatusConflict, err.Error())
	case errors.Is(err, ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, err.Error())
	case errors.Is(err, ErrOrderNotFound):
		httpx.WriteError(w, http.StatusNotFound, err.Error())
	default:
		log.Printf("pesanan service error: %v", err)
		httpx.WriteError(w, http.StatusBadGateway, "Terjadi kesalahan pada layanan pesanan")
	}
}

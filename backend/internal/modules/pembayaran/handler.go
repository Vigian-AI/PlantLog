package pembayaran

import (
	"errors"
	"io"
	"log"
	"net/http"

	"plantlog/backend/internal/platform/httpx"
)

type AuthVerifier interface {
	UserID(r *http.Request) (string, bool)
}

type Handler struct {
	service *Service
	auth    AuthVerifier
}

func NewHandler(service *Service, auth AuthVerifier) *Handler {
	return &Handler{service: service, auth: auth}
}

func (h *Handler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/v1/webhook/pembayaran", h.webhook)
	mux.HandleFunc("GET /api/v1/pembayaran/{pesanan_id}", h.statusByOrder)
	mux.HandleFunc("POST /api/v1/pembayaran/{pesanan_id}/simulasi-bayar", h.simulateDummyPayment)
}

func (h *Handler) webhook(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	rawBody, err := io.ReadAll(r.Body)
	if err != nil || len(rawBody) == 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Body webhook tidak valid")
		return
	}

	payment, err := h.service.HandleWebhook(r.Context(), rawBody)
	if err != nil {
		switch {
		case errors.Is(err, ErrInvalidSignature):
			httpx.WriteError(w, http.StatusUnauthorized, err.Error())
		case errors.Is(err, ErrAmountMismatch):
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
		case errors.Is(err, ErrNotFound):
			httpx.WriteError(w, http.StatusNotFound, err.Error())
		default:
			log.Printf("pembayaran.webhook error: %v", err)
			httpx.WriteError(w, http.StatusBadGateway, "Gagal memproses webhook pembayaran")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusOK, payment, nil)
}

func (h *Handler) statusByOrder(w http.ResponseWriter, r *http.Request) {
	if h.auth != nil {
		if _, ok := h.auth.UserID(r); !ok {
			httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
			return
		}
	}

	orderID := r.PathValue("pesanan_id")
	payment, err := h.service.GetByOrderID(r.Context(), orderID)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			httpx.WriteError(w, http.StatusNotFound, err.Error())
			return
		}
		log.Printf("pembayaran.statusByOrder error (order=%s): %v", orderID, err)
		httpx.WriteError(w, http.StatusBadGateway, "Gagal mengambil status pembayaran")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, payment, nil)
}

func (h *Handler) simulateDummyPayment(w http.ResponseWriter, r *http.Request) {
	if h.auth != nil {
		if _, ok := h.auth.UserID(r); !ok {
			httpx.WriteError(w, http.StatusUnauthorized, "Login diperlukan")
			return
		}
	}

	orderID := r.PathValue("pesanan_id")
	payment, err := h.service.SimulateDummyPayment(r.Context(), orderID)
	if err != nil {
		switch {
		case errors.Is(err, ErrNotFound):
			httpx.WriteError(w, http.StatusNotFound, err.Error())
		case errors.Is(err, ErrDummyNotAllowed):
			httpx.WriteError(w, http.StatusForbidden, err.Error())
		default:
			log.Printf("pembayaran.simulateDummyPayment error (order=%s): %v", orderID, err)
			httpx.WriteError(w, http.StatusBadGateway, "Gagal memproses simulasi pembayaran")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusOK, payment, nil)
}

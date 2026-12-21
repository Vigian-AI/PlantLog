package httpx

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
)

// Envelope is the uniform PlantLog REST API response shape:
// { "data": ..., "meta": ..., "error": ... }
type Envelope struct {
	Data  any `json:"data"`
	Meta  any `json:"meta"`
	Error any `json:"error"`
}

// Response aliases Envelope for modules using the Response type name.
type Response = Envelope

// ErrorPayload is the structured error object inside Envelope.Error.
type ErrorPayload struct {
	Message string            `json:"message"`
	Code    string            `json:"code,omitempty"`
	Fields  map[string]string `json:"fields,omitempty"`
}

// PageMeta holds pagination metadata for list endpoints.
type PageMeta struct {
	Page  int `json:"page"`
	Limit int `json:"limit"`
	Total int `json:"total"`
}

// WriteJSON encodes an Envelope response with the given HTTP status code.
func WriteJSON(w http.ResponseWriter, status int, data any, meta any) {
	writeEnvelope(w, status, Envelope{Data: data, Meta: meta, Error: nil})
}

// WriteError writes a standardized JSON error response.
func WriteError(w http.ResponseWriter, status int, message string) {
	writeEnvelope(w, status, Envelope{
		Data:  nil,
		Meta:  nil,
		Error: ErrorPayload{Message: message},
	})
}

// WriteValidationError writes a 400 error with field-level details.
func WriteValidationError(w http.ResponseWriter, message string, fields map[string]string) {
	writeEnvelope(w, http.StatusBadRequest, Envelope{
		Data: nil,
		Meta: nil,
		Error: ErrorPayload{
			Message: message,
			Code:    "VALIDATION_ERROR",
			Fields:  fields,
		},
	})
}

func writeEnvelope(w http.ResponseWriter, status int, payload Envelope) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		slog.Error("encode http json response failed", "error", err)
	}
}

// DecodeJSON strictly decodes a single JSON object from r.Body up to maxBytes (default 1 MB).
func DecodeJSON(w http.ResponseWriter, r *http.Request, dst any, maxBytes int64) error {
	if maxBytes <= 0 {
		maxBytes = 1 << 20
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(dst); err != nil {
		return err
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return errors.New("body must contain a single JSON object")
	}
	return nil
}

// ParsePagination reads page and limit query params with safe bounds.
func ParsePagination(r *http.Request, defaultLimit, maxLimit int) (page, limit, offset int) {
	if defaultLimit <= 0 {
		defaultLimit = 20
	}
	if maxLimit <= 0 {
		maxLimit = 50
	}
	page, _ = strconv.Atoi(r.URL.Query().Get("page"))
	limit, _ = strconv.Atoi(r.URL.Query().Get("limit"))
	if page < 1 {
		page = 1
	}
	if page > 10000 {
		page = 10000
	}
	if limit < 1 {
		limit = defaultLimit
	}
	if limit > maxLimit {
		limit = maxLimit
	}
	offset = (page - 1) * limit
	return page, limit, offset
}

// BearerToken extracts the Bearer token from the Authorization header.
func BearerToken(r *http.Request) string {
	authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
	if len(authHeader) < 7 || !strings.EqualFold(authHeader[:7], "bearer ") {
		return ""
	}
	return strings.TrimSpace(authHeader[7:])
}

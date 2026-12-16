package alamat

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"plantlog/backend/internal/modules/auth"
	"plantlog/backend/internal/platform/httpx"
)

type memAlamatRepo struct {
	items map[string]Alamat
}

func newMemAlamatRepo() *memAlamatRepo {
	return &memAlamatRepo{items: make(map[string]Alamat)}
}

func (r *memAlamatRepo) ListByUser(_ context.Context, userID string, onlyToko *bool) ([]Alamat, error) {
	out := make([]Alamat, 0)
	for _, a := range r.items {
		if a.UserID != userID {
			continue
		}
		if onlyToko != nil && a.IsToko != *onlyToko {
			continue
		}
		out = append(out, a)
	}
	return out, nil
}

func (r *memAlamatRepo) GetByID(_ context.Context, id, userID string) (Alamat, error) {
	a, ok := r.items[id]
	if !ok || a.UserID != userID {
		return Alamat{}, ErrNotFound
	}
	return a, nil
}

func (r *memAlamatRepo) GetStoreAddress(_ context.Context) (Alamat, error) {
	for _, a := range r.items {
		if a.IsToko {
			return a, nil
		}
	}
	return Alamat{}, ErrNotFound
}

func (r *memAlamatRepo) Create(_ context.Context, userID string, input AlamatInput) (Alamat, error) {
	if input.IsToko {
		for k, existing := range r.items {
			if existing.UserID == userID && existing.IsToko {
				existing.IsToko = false
				r.items[k] = existing
			}
		}
	}
	now := time.Now()
	a := Alamat{
		ID:            uuid.NewString(),
		UserID:        userID,
		Label:         input.Label,
		Penerima:      input.Penerima,
		NoHP:          input.NoHP,
		AlamatLengkap: input.AlamatLengkap,
		Kecamatan:     input.Kecamatan,
		Kota:          input.Kota,
		Provinsi:      input.Provinsi,
		KodePos:       input.KodePos,
		AreaID:        input.AreaID,
		Latitude:      input.Latitude,
		Longitude:     input.Longitude,
		IsToko:        input.IsToko,
		CreatedAt:     now,
		UpdatedAt:     now,
	}
	r.items[a.ID] = a
	return a, nil
}

func (r *memAlamatRepo) Update(_ context.Context, id, userID string, input AlamatInput) (Alamat, error) {
	existing, ok := r.items[id]
	if !ok || existing.UserID != userID {
		return Alamat{}, ErrNotFound
	}
	if input.IsToko {
		for k, item := range r.items {
			if item.UserID == userID && item.IsToko && item.ID != id {
				item.IsToko = false
				r.items[k] = item
			}
		}
	}
	existing.Label = input.Label
	existing.Penerima = input.Penerima
	existing.NoHP = input.NoHP
	existing.AlamatLengkap = input.AlamatLengkap
	existing.Kecamatan = input.Kecamatan
	existing.Kota = input.Kota
	existing.Provinsi = input.Provinsi
	existing.KodePos = input.KodePos
	existing.AreaID = input.AreaID
	existing.Latitude = input.Latitude
	existing.Longitude = input.Longitude
	existing.IsToko = input.IsToko
	existing.UpdatedAt = time.Now()
	r.items[id] = existing
	return existing, nil
}

func (r *memAlamatRepo) Delete(_ context.Context, id, userID string) error {
	existing, ok := r.items[id]
	if !ok || existing.UserID != userID {
		return ErrNotFound
	}
	delete(r.items, id)
	return nil
}

type stubAuthMW struct {
	identity auth.Identity
}

func (s stubAuthMW) Authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r.WithContext(auth.WithIdentity(r.Context(), s.identity)))
	})
}

func (s stubAuthMW) RequireRole(_ ...string) httpx.Middleware {
	return func(next http.Handler) http.Handler { return next }
}

func TestAlamatCRUDCrossUserIsolationAndStorePermission(t *testing.T) {
	repo := newMemAlamatRepo()
	mod := NewModule(repo)

	buyerMux := http.NewServeMux()
	mod.RegisterRoutes(buyerMux, stubAuthMW{identity: auth.Identity{UserID: "buyer-1", Role: auth.RolePembeli}})

	// Buyer cannot create store address (is_toko=true)
	req := httptest.NewRequest(http.MethodPost, "/api/v1/alamat", strings.NewReader(`{
		"label":"Toko",
		"penerima":"Indah",
		"no_hp":"08123456789",
		"alamat_lengkap":"Jl. Cempaka No. 14",
		"kota":"Bandung",
		"provinsi":"Jawa Barat",
		"is_toko":true
	}`))
	rec := httptest.NewRecorder()
	buyerMux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 when buyer sets is_toko=true, got %d", rec.Code)
	}

	// Buyer creates normal address with kecamatan, kota & provinsi
	req = httptest.NewRequest(http.MethodPost, "/api/v1/alamat", strings.NewReader(`{
		"label":"Rumah",
		"penerima":"Indah",
		"no_hp":"08123456789",
		"alamat_lengkap":"Jl. Melati No. 7",
		"kecamatan":"Coblong",
		"kota":"Bandung",
		"provinsi":"Jawa Barat",
		"kode_pos":"40115"
	}`))
	rec = httptest.NewRecorder()
	buyerMux.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	var createdResp struct {
		Data Alamat `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &createdResp); err != nil {
		t.Fatalf("decode created alamat: %v", err)
	}
	createdID := createdResp.Data.ID
	if createdResp.Data.Kecamatan != "Coblong" || createdResp.Data.Kota != "Bandung" || createdResp.Data.Provinsi != "Jawa Barat" {
		t.Fatalf("expected kecamatan/kota/provinsi saved, got %+v", createdResp.Data)
	}

	// Another user cannot GET, PUT, or DELETE buyer-1's address -> 404 (filtered by user_id)
	otherMux := http.NewServeMux()
	mod.RegisterRoutes(otherMux, stubAuthMW{identity: auth.Identity{UserID: "buyer-2", Role: auth.RolePembeli}})

	rec = httptest.NewRecorder()
	otherMux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/alamat/"+createdID, nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 when another user GETs alamat, got %d", rec.Code)
	}

	rec = httptest.NewRecorder()
	otherMux.ServeHTTP(rec, httptest.NewRequest(http.MethodPut, "/api/v1/alamat/"+createdID, strings.NewReader(`{
		"label":"Hack",
		"penerima":"Other",
		"no_hp":"08123456789",
		"alamat_lengkap":"Jl. Palsu No. 1",
		"kota":"Jakarta",
		"provinsi":"DKI Jakarta"
	}`)))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 when another user PUTs alamat, got %d", rec.Code)
	}

	rec = httptest.NewRecorder()
	otherMux.ServeHTTP(rec, httptest.NewRequest(http.MethodDelete, "/api/v1/alamat/"+createdID, nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 when another user DELETEs alamat, got %d", rec.Code)
	}

	// Seller can create store address (is_toko=true)
	sellerMux := http.NewServeMux()
	mod.RegisterRoutes(sellerMux, stubAuthMW{identity: auth.Identity{UserID: "seller-1", Role: auth.RolePenjual}})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/alamat", strings.NewReader(`{
		"label":"Kebun PlantLog",
		"penerima":"Admin PlantLog",
		"no_hp":"081111222333",
		"alamat_lengkap":"Jl. Cempaka No. 14",
		"kota":"Bandung",
		"provinsi":"Jawa Barat",
		"kode_pos":"40114",
		"is_toko":true
	}`))
	rec = httptest.NewRecorder()
	sellerMux.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for seller store address, got %d: %s", rec.Code, rec.Body.String())
	}

	// Buyer deletes own address
	rec = httptest.NewRecorder()
	buyerMux.ServeHTTP(rec, httptest.NewRequest(http.MethodDelete, "/api/v1/alamat/"+createdID, nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on delete, got %d: %s", rec.Code, rec.Body.String())
	}
}

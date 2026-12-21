package tanaman

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"plantlog/backend/internal/platform/supabase"
)

func TestReadPlantValidatesAndAppliesDefaults(t *testing.T) {
	tests := []struct {
		name       string
		body       string
		wantStatus int
		wantWeight int
		wantActive bool
	}{
		{
			name:       "valid plant defaults weight and active status",
			body:       `{"nama_tanaman":"Monstera","harga":120000,"stok_pot":3}`,
			wantStatus: http.StatusOK,
			wantWeight: 500,
			wantActive: true,
		},
		{
			name:       "negative stock is rejected",
			body:       `{"nama_tanaman":"Monstera","harga":120000,"stok_pot":-1}`,
			wantStatus: http.StatusBadRequest,
		},
		{
			name:       "valid plant with category and specimen code",
			body:       `{"nama_tanaman":"Echeveria","harga":45000,"stok_pot":5,"kategori":"sukulen_kaktus","kode_spesimen":"SUC-01"}`,
			wantStatus: http.StatusOK,
			wantWeight: 500,
			wantActive: true,
		},
		{
			name:       "invalid category is rejected",
			body:       `{"nama_tanaman":"Monstera","harga":120000,"stok_pot":1,"kategori":"tidak_valid"}`,
			wantStatus: http.StatusBadRequest,
		},
		{
			name:       "negative watering frequency is rejected",
			body:       `{"nama_tanaman":"Monstera","harga":120000,"stok_pot":1,"frekuensi_siram_hari":-1}`,
			wantStatus: http.StatusBadRequest,
		},
		{
			name:       "empty name is rejected",
			body:       `{"nama_tanaman":" ","harga":120000,"stok_pot":1}`,
			wantStatus: http.StatusBadRequest,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			request := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(test.body))
			plant, ok := readPlant(recorder, request)
			if test.wantStatus == http.StatusOK {
				if !ok {
					t.Fatal("expected valid plant")
				}
				if plant.BeratGram != test.wantWeight || plant.Aktif == nil || *plant.Aktif != test.wantActive {
					t.Fatalf("unexpected defaults: weight=%d active=%v", plant.BeratGram, plant.Aktif)
				}
				return
			}
			if ok || recorder.Code != test.wantStatus {
				t.Fatalf("expected status %d and invalid plant; got status %d, valid=%t", test.wantStatus, recorder.Code, ok)
			}
		})
	}
}

func TestListAppliesFiltersAndReturnsPaginationMetadata(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/rest/v1/tanaman" {
			t.Errorf("unexpected upstream path: %s", r.URL.Path)
		}
		if r.Header.Get("apikey") != "api-key" || r.Header.Get("Authorization") != "Bearer service-key" {
			t.Errorf("Supabase service credentials were not forwarded")
		}
		if r.Header.Get("Prefer") != "count=exact" {
			t.Errorf("exact count was not requested")
		}
		if r.URL.Query().Get("or") != "(nama_tanaman.ilike.*monstera*,nama_toko.ilike.*monstera*)" ||
			r.URL.Query().Get("offset") != "2" ||
			r.URL.Query().Get("limit") != "2" ||
			r.URL.Query().Get("order") != "harga.desc" {
			t.Errorf("unexpected Supabase query: %s", r.URL.RawQuery)
		}
		w.Header().Set("Content-Range", "2-3/7")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`[]`))
	}))
	defer upstream.Close()

	client := supabase.New(upstream.URL, "api-key", "service-key")
	handler := NewHandler(client)
	request := httptest.NewRequest(http.MethodGet, "/api/v1/tanaman?search=monstera&page=2&limit=2&sort=harga_desc", nil)
	recorder := httptest.NewRecorder()
	handler.Routes().ServeHTTP(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d: %s", recorder.Code, recorder.Body.String())
	}
	var response struct {
		Meta PageMeta `json:"meta"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if response.Meta != (PageMeta{Page: 2, Limit: 2, Total: 7}) {
		t.Fatalf("unexpected pagination metadata: %+v", response.Meta)
	}
}

func TestCreateRequiresSellerRole(t *testing.T) {
	createCalled := false
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/auth/v1/user":
			if r.Header.Get("Authorization") != "Bearer buyer-token" {
				t.Errorf("user token was not forwarded to Supabase Auth")
			}
			_, _ = w.Write([]byte(`{"id":"user-123"}`))
		case "/rest/v1/profiles":
			if r.Header.Get("Authorization") != "Bearer service-key" {
				t.Errorf("service token was not used for profile lookup")
			}
			_, _ = w.Write([]byte(`[{"peran":"pembeli"}]`))
		case "/rest/v1/toko_profil":
			_, _ = w.Write([]byte(`[]`))
		case "/rest/v1/tanaman":
			createCalled = true
		default:
			t.Errorf("unexpected upstream path: %s", r.URL.Path)
		}
	}))
	defer upstream.Close()

	handler := NewHandler(supabase.New(upstream.URL, "api-key", "service-key"))
	request := httptest.NewRequest(http.MethodPost, "/api/v1/tanaman", strings.NewReader(
		`{"nama_tanaman":"Monstera","harga":120000,"stok_pot":1}`,
	))
	request.Header.Set("Authorization", "Bearer buyer-token")
	recorder := httptest.NewRecorder()
	handler.Routes().ServeHTTP(recorder, request)

	if recorder.Code != http.StatusForbidden {
		t.Fatalf("expected status 403 for buyer, got %d: %s", recorder.Code, recorder.Body.String())
	}
	if createCalled {
		t.Fatal("buyer request reached the privileged plant write endpoint")
	}
}

func TestPlantOrderRejectsUnknownSort(t *testing.T) {
	if got := plantOrder("not-a-sort"); got != "unggulan.desc,urutan_unggulan.asc,created_at.desc" {
		t.Fatalf("unexpected default sort %q", got)
	}
	if got := plantOrder("harga_asc"); got != "harga.asc" {
		t.Fatalf("unexpected price sort %q", got)
	}
	if got := plantOrder("terbaru"); got != "created_at.desc" {
		t.Fatalf("unexpected newest sort %q", got)
	}
}

func TestUpdateAndRemoveEnforceSellerOwnershipAndSelectGaleriFoto(t *testing.T) {
	var lastQueryPenjualID string
	var lastQuerySelect string
	var lastBody Plant
	returnEmpty := false

	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/auth/v1/user":
			_, _ = w.Write([]byte(`{"id":"seller-1"}`))
		case "/rest/v1/profiles":
			_, _ = w.Write([]byte(`[{"peran":"penjual"}]`))
		case "/rest/v1/toko_profil":
			_, _ = w.Write([]byte(`[{"nama_toko":"Kebun Nusantara"}]`))
		case "/rest/v1/tanaman":
			lastQueryPenjualID = r.URL.Query().Get("penjual_id")
			lastQuerySelect = r.URL.Query().Get("select")
			_ = json.NewDecoder(r.Body).Decode(&lastBody)
			if returnEmpty {
				_, _ = w.Write([]byte(`[]`))
				return
			}
			_, _ = w.Write([]byte(`[{"id":"plant-1","penjual_id":"seller-1","nama_tanaman":"Monstera","galeri_foto":["https://img/1.jpg"]}]`))
		default:
			t.Errorf("unexpected upstream path: %s", r.URL.Path)
		}
	}))
	defer upstream.Close()

	handler := NewHandler(supabase.New(upstream.URL, "api-key", "service-key"))

	// PUT by owner: must scope penjual_id, prevent body spoofing, and select galeri_foto
	req := httptest.NewRequest(http.MethodPut, "/api/v1/tanaman/plant-1", strings.NewReader(
		`{"penjual_id":"other-seller","nama_tanaman":"Monstera","harga":150000,"stok_pot":2,"galeri_foto":["https://img/1.jpg"]}`,
	))
	req.Header.Set("Authorization", "Bearer seller-token")
	rec := httptest.NewRecorder()
	handler.Routes().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on owner update, got %d: %s", rec.Code, rec.Body.String())
	}
	if lastQueryPenjualID != "eq.seller-1" {
		t.Fatalf("expected penjual_id filter eq.seller-1, got %q", lastQueryPenjualID)
	}
	if !strings.Contains(lastQuerySelect, "galeri_foto") {
		t.Fatalf("expected galeri_foto in select query, got %q", lastQuerySelect)
	}
	if lastBody.PenjualID != "seller-1" {
		t.Fatalf("expected body penjual_id forced to seller-1, got %q", lastBody.PenjualID)
	}
	if lastBody.NamaToko != "Kebun Nusantara" {
		t.Fatalf("expected nama_toko auto-populated from toko_profil, got %q", lastBody.NamaToko)
	}
	var updateResp struct {
		Data Plant `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &updateResp); err != nil {
		t.Fatalf("expected single Plant object in data envelope, got %s: %v", rec.Body.String(), err)
	}
	if updateResp.Data.ID != "plant-1" {
		t.Fatalf("expected returned plant id plant-1, got %q", updateResp.Data.ID)
	}

	// PUT & DELETE on another seller's plant returns 404 when Supabase returns []
	returnEmpty = true
	req = httptest.NewRequest(http.MethodPut, "/api/v1/tanaman/plant-other", strings.NewReader(
		`{"nama_tanaman":"Monstera","harga":150000,"stok_pot":2}`,
	))
	req.Header.Set("Authorization", "Bearer seller-token")
	rec = httptest.NewRecorder()
	handler.Routes().ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 on non-owner update, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodDelete, "/api/v1/tanaman/plant-other", nil)
	req.Header.Set("Authorization", "Bearer seller-token")
	rec = httptest.NewRecorder()
	handler.Routes().ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 on non-owner delete, got %d", rec.Code)
	}
	if lastQueryPenjualID != "eq.seller-1" {
		t.Fatalf("expected penjual_id filter eq.seller-1 on delete, got %q", lastQueryPenjualID)
	}
}

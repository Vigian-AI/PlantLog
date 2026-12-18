package tanaman

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"plantlog/backend/internal/platform/supabase"
)

const plantSelect = "id,penjual_id,nama_toko,nama_tanaman,harga,stok_pot,foto_tanaman,galeri_foto,deskripsi,berat_gram,panjang_cm,lebar_cm,tinggi_cm,kode_spesimen,kategori,tingkat_kesulitan,kebutuhan_cahaya,frekuensi_siram_hari,aktif,unggulan,urutan_unggulan,created_at"

type Handler struct {
	supabase *supabase.Client
}

func NewHandler(client *supabase.Client) *Handler {
	return &Handler{supabase: client}
}

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	h.RegisterRoutes(mux)
	return mux
}

func (h *Handler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /health", h.health)
	mux.HandleFunc("GET /api/v1/tanaman", h.list)
	mux.HandleFunc("GET /api/v1/tanaman/{id}", h.get)
	mux.HandleFunc("POST /api/v1/tanaman", h.create)
	mux.HandleFunc("PUT /api/v1/tanaman/{id}", h.update)
	mux.HandleFunc("DELETE /api/v1/tanaman/{id}", h.remove)
}

func (h *Handler) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, Response{Data: map[string]string{"status": "ok"}, Meta: nil, Error: nil})
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if page < 1 {
		page = 1
	}
	if page > 10000 {
		page = 10000
	}
	if limit < 1 {
		limit = 20
	}
	if limit > 50 {
		limit = 50
	}

	query := url.Values{
		"select": {plantSelect},
		"aktif":  {"eq.true"},
		"order":  {plantOrder(r.URL.Query().Get("sort"))},
		"limit":  {strconv.Itoa(limit)},
		"offset": {strconv.Itoa((page - 1) * limit)},
	}
	search := strings.TrimSpace(r.URL.Query().Get("search"))
	if len(search) > 100 {
		writeError(w, http.StatusBadRequest, "Pencarian maksimal 100 karakter")
		return
	}
	if search != "" {
		query.Set("or", "(nama_tanaman.ilike.*"+search+"*,nama_toko.ilike.*"+search+"*)")
	}
	penjualID := strings.TrimSpace(r.URL.Query().Get("penjual_id"))
	if penjualID != "" {
		query.Set("penjual_id", "eq."+penjualID)
	}
	kategori := strings.TrimSpace(r.URL.Query().Get("kategori"))
	if kategori != "" {
		query.Set("kategori", "eq."+kategori)
	}

	body, headers, err := h.supabase.Get(r.Context(), "tanaman", query, "")
	if err != nil {
		log.Printf("tanaman.list supabase get error: %v", err)
		writeError(w, http.StatusBadGateway, "Gagal mengambil katalog tanaman dari Supabase")
		return
	}
	var plants []Plant
	if err := json.Unmarshal(body, &plants); err != nil {
		log.Printf("tanaman.list decode error: %v", err)
		writeError(w, http.StatusBadGateway, "Respons katalog Supabase tidak valid")
		return
	}
	total := parseTotal(headers.Get("Content-Range"), len(plants))
	writeJSON(w, http.StatusOK, Response{
		Data: plants,
		Meta: PageMeta{Page: page, Limit: limit, Total: total},
	})
}

func (h *Handler) get(w http.ResponseWriter, r *http.Request) {
	query := url.Values{"select": {plantSelect}, "id": {"eq." + r.PathValue("id")}, "aktif": {"eq.true"}, "limit": {"1"}}
	body, _, err := h.supabase.Get(r.Context(), "tanaman", query, "")
	if err != nil {
		log.Printf("tanaman.get supabase get error (id=%s): %v", r.PathValue("id"), err)
		writeError(w, http.StatusBadGateway, "Gagal mengambil detail tanaman dari Supabase")
		return
	}
	var plants []Plant
	if err := json.Unmarshal(body, &plants); err != nil {
		log.Printf("tanaman.get decode error (id=%s): %v", r.PathValue("id"), err)
		writeError(w, http.StatusBadGateway, "Respons tanaman Supabase tidak valid")
		return
	}
	if len(plants) == 0 {
		writeError(w, http.StatusNotFound, "Tanaman tidak ditemukan")
		return
	}
	writeJSON(w, http.StatusOK, Response{Data: plants[0], Meta: nil, Error: nil})
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	userID, ok := h.requireSeller(w, r)
	if !ok {
		return
	}
	plant, ok := readPlant(w, r)
	if !ok {
		return
	}
	plant.PenjualID = userID
	if strings.TrimSpace(plant.NamaToko) == "" {
		plant.NamaToko = h.lookupStoreName(r, userID)
	}
	body, err := json.Marshal(plant)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal menyiapkan data tanaman")
		return
	}
	result, err := h.supabase.Write(r.Context(), http.MethodPost, "tanaman", url.Values{"select": {plantSelect}}, body, "return=representation")
	if err != nil {
		log.Printf("tanaman.create supabase write error (user=%s): %v", userID, err)
		writeError(w, http.StatusBadGateway, "Gagal menyimpan tanaman di Supabase")
		return
	}
	writeJSON(w, http.StatusCreated, Response{Data: json.RawMessage(result), Meta: nil, Error: nil})
}

func (h *Handler) update(w http.ResponseWriter, r *http.Request) {
	userID, ok := h.requireSeller(w, r)
	if !ok {
		return
	}
	plant, ok := readPlant(w, r)
	if !ok {
		return
	}
	plant.PenjualID = userID
	if strings.TrimSpace(plant.NamaToko) == "" {
		plant.NamaToko = h.lookupStoreName(r, userID)
	}
	body, err := json.Marshal(plant)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal menyiapkan data tanaman")
		return
	}
	query := url.Values{
		"id":         {"eq." + r.PathValue("id")},
		"penjual_id": {"eq." + userID},
		"select":     {plantSelect},
	}
	result, err := h.supabase.Write(r.Context(), http.MethodPatch, "tanaman", query, body, "return=representation")
	if err != nil {
		log.Printf("tanaman.update supabase write error (id=%s, user=%s): %v", r.PathValue("id"), userID, err)
		writeError(w, http.StatusBadGateway, "Gagal memperbarui tanaman di Supabase")
		return
	}
	if emptyArray(result) {
		writeError(w, http.StatusNotFound, "Tanaman tidak ditemukan atau bukan milik toko Anda")
		return
	}
	writeJSON(w, http.StatusOK, Response{Data: json.RawMessage(result), Meta: nil, Error: nil})
}

func (h *Handler) remove(w http.ResponseWriter, r *http.Request) {
	userID, ok := h.requireSeller(w, r)
	if !ok {
		return
	}
	query := url.Values{
		"id":         {"eq." + r.PathValue("id")},
		"penjual_id": {"eq." + userID},
		"select":     {"id"},
	}
	body, err := json.Marshal(map[string]bool{"aktif": false})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal menyiapkan data tanaman")
		return
	}
	result, err := h.supabase.Write(r.Context(), http.MethodPatch, "tanaman", query, body, "return=representation")
	if err != nil {
		log.Printf("tanaman.remove supabase write error (id=%s, user=%s): %v", r.PathValue("id"), userID, err)
		writeError(w, http.StatusBadGateway, "Gagal menonaktifkan tanaman di Supabase")
		return
	}
	if emptyArray(result) {
		writeError(w, http.StatusNotFound, "Tanaman tidak ditemukan atau bukan milik toko Anda")
		return
	}
	writeJSON(w, http.StatusOK, Response{Data: map[string]bool{"deactivated": true}, Meta: nil, Error: nil})
}

func (h *Handler) lookupStoreName(r *http.Request, userID string) string {
	query := url.Values{
		"select":     {"nama_toko"},
		"pemilik_id": {"eq." + userID},
		"limit":      {"1"},
	}
	body, _, err := h.supabase.Get(r.Context(), "toko_profil", query, "")
	if err != nil {
		return ""
	}
	var rows []struct {
		NamaToko string `json:"nama_toko"`
	}
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return ""
	}
	return strings.TrimSpace(rows[0].NamaToko)
}

func (h *Handler) requireSeller(w http.ResponseWriter, r *http.Request) (string, bool) {
	token := strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
	if token == "" || token == r.Header.Get("Authorization") {
		writeError(w, http.StatusUnauthorized, "Login diperlukan")
		return "", false
	}

	userID, err := h.supabase.UserID(r.Context(), token)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "Sesi login tidak valid atau telah berakhir")
		return "", false
	}
	query := url.Values{"select": {"peran"}, "id": {"eq." + userID}, "limit": {"1"}}
	body, _, err := h.supabase.Get(r.Context(), "profiles", query, "")
	if err != nil {
		log.Printf("tanaman.requireSeller supabase profile error (user=%s): %v", userID, err)
		writeError(w, http.StatusBadGateway, "Gagal memverifikasi peran pengguna")
		return "", false
	}
	var profiles []Profile
	if err := json.Unmarshal(body, &profiles); err != nil {
		log.Printf("tanaman.requireSeller decode profile error (user=%s): %v", userID, err)
		writeError(w, http.StatusBadGateway, "Respons profil Supabase tidak valid")
		return "", false
	}
	if len(profiles) == 0 || profiles[0].Peran != "penjual" {
		writeError(w, http.StatusForbidden, "Akses khusus penjual")
		return "", false
	}
	return userID, true
}

func readPlant(w http.ResponseWriter, r *http.Request) (Plant, bool) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	var plant Plant
	if err := decoder.Decode(&plant); err != nil {
		writeError(w, http.StatusBadRequest, "Data tanaman harus berupa JSON yang valid")
		return Plant{}, false
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "Body harus berisi satu objek JSON")
		return Plant{}, false
	}
	plant.NamaTanaman = strings.TrimSpace(plant.NamaTanaman)
	if plant.KodeSpesimen != nil {
		trimmed := strings.TrimSpace(*plant.KodeSpesimen)
		plant.KodeSpesimen = &trimmed
	}
	if plant.KebutuhanCahaya != nil {
		trimmed := strings.TrimSpace(*plant.KebutuhanCahaya)
		plant.KebutuhanCahaya = &trimmed
	}
	if plant.NamaTanaman == "" || len([]rune(plant.NamaTanaman)) > 100 {
		writeError(w, http.StatusBadRequest, "Nama tanaman wajib diisi dan maksimal 100 karakter")
		return Plant{}, false
	}
	if plant.Harga < 0 || plant.StokPot < 0 || (plant.FrekuensiSiramHari != nil && *plant.FrekuensiSiramHari < 0) {
		writeError(w, http.StatusBadRequest, "Harga, stok, dan frekuensi siram tidak boleh bernilai negatif")
		return Plant{}, false
	}
	if plant.BeratGram == 0 {
		plant.BeratGram = 500
	}
	if plant.BeratGram < 1 {
		writeError(w, http.StatusBadRequest, "Berat tanaman harus lebih dari 0 gram")
		return Plant{}, false
	}
	if plant.Aktif == nil {
		active := true
		plant.Aktif = &active
	}
	if plant.Kategori != "" &&
		plant.Kategori != "daun_hias" &&
		plant.Kategori != "sukulen_kaktus" &&
		plant.Kategori != "tanaman_gantung" &&
		plant.Kategori != "berbunga" {
		writeError(w, http.StatusBadRequest, "Kategori harus daun_hias, sukulen_kaktus, tanaman_gantung, atau berbunga")
		return Plant{}, false
	}
	if plant.TingkatKesulitan != "" && plant.TingkatKesulitan != "mudah" && plant.TingkatKesulitan != "sedang" && plant.TingkatKesulitan != "sulit" {
		writeError(w, http.StatusBadRequest, "Tingkat kesulitan harus mudah, sedang, atau sulit")
		return Plant{}, false
	}
	return plant, true
}

func plantOrder(sort string) string {
	switch sort {
	case "harga_asc":
		return "harga.asc"
	case "harga_desc":
		return "harga.desc"
	case "terbaru":
		return "created_at.desc"
	case "nama_asc":
		return "nama_tanaman.asc"
	case "nama_desc":
		return "nama_tanaman.desc"
	default:
		return "unggulan.desc,urutan_unggulan.asc,created_at.desc"
	}
}

func parseTotal(contentRange string, fallback int) int {
	_, total, ok := strings.Cut(contentRange, "/")
	if !ok || total == "*" {
		return fallback
	}
	value, err := strconv.Atoi(total)
	if err != nil {
		return fallback
	}
	return value
}

func emptyArray(body []byte) bool {
	var rows []json.RawMessage
	return json.Unmarshal(body, &rows) == nil && len(rows) == 0
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, Response{Data: nil, Meta: nil, Error: map[string]string{"message": message}})
}

func writeJSON(w http.ResponseWriter, status int, response Response) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(response); err != nil {
		log.Printf("encode API response: %v", err)
	}
}

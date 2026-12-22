package pesanan

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"plantlog/backend/internal/platform/supabase"
)

var (
	ErrOrderNotFound    = errors.New("pesanan tidak ditemukan")
	ErrForbidden        = errors.New("akses pesanan ditolak")
	ErrInvalidState     = errors.New("status pesanan tidak valid untuk aksi ini")
	ErrInsufficientStock = errors.New("stok tanaman tidak mencukupi")
)

type CheckoutDBParams struct {
	Kode         string
	PembeliID    string
	AlamatKirim  json.RawMessage
	Kurir        string
	Layanan      string
	EstimasiHari string
	OpsiPacking  string
	BiayaPacking float64
	Ongkir       float64
	FeePlatform  float64
	ExpiresAt    time.Time
	Items        []CheckoutItemInput
}

type PlantOwnerInfo struct {
	ID        string `json:"id"`
	PenjualID string `json:"penjual_id"`
	NamaToko  string `json:"nama_toko"`
}

type Repository interface {
	CheckoutAtomic(ctx context.Context, params CheckoutDBParams) (Order, error)
	FindPlantOwners(ctx context.Context, plantIDs []string) (map[string]PlantOwnerInfo, error)
	SetOrderSeller(ctx context.Context, orderID, sellerID, namaToko string) error
	ListByBuyer(ctx context.Context, buyerID string) ([]Order, error)
	ListBySeller(ctx context.Context, sellerID string) ([]Order, error)
	ListAll(ctx context.Context) ([]Order, error)
	FindByID(ctx context.Context, id string) (Order, error)
	FindItemsByOrderID(ctx context.Context, orderID string) ([]OrderItem, error)
	CancelAtomic(ctx context.Context, orderID, buyerID string) error
	UpdateStatus(ctx context.Context, orderID, status string, extra map[string]any) (Order, error)
	CreateClaim(ctx context.Context, claim WarrantyClaim) (WarrantyClaim, error)
	HasClaim(ctx context.Context, orderID string) (bool, error)
	IsSelfPickupEnabled(ctx context.Context, sellerID string) (bool, error)
	ReleaseExpired(ctx context.Context) (int, error)
}

type SupabaseRepository struct {
	client *supabase.Client
}

func NewSupabaseRepository(client *supabase.Client) *SupabaseRepository {
	return &SupabaseRepository{client: client}
}

func (r *SupabaseRepository) CheckoutAtomic(ctx context.Context, params CheckoutDBParams) (Order, error) {
	payload := map[string]any{
		"p_kode":          params.Kode,
		"p_pembeli_id":    params.PembeliID,
		"p_alamat_kirim":  json.RawMessage(params.AlamatKirim),
		"p_kurir":         params.Kurir,
		"p_layanan":       params.Layanan,
		"p_estimasi_hari": params.EstimasiHari,
		"p_opsi_packing":  params.OpsiPacking,
		"p_biaya_packing": params.BiayaPacking,
		"p_ongkir":        params.Ongkir,
		"p_fee_platform":  params.FeePlatform,
		"p_expires_at":    params.ExpiresAt,
		"p_items":         params.Items,
	}
	body, err := r.client.RPC(ctx, "checkout_pesanan", payload)
	if err != nil {
		msg := err.Error()
		if strings.Contains(msg, "STOK_TIDAK_CUKUP") {
			return Order{}, ErrInsufficientStock
		}
		if strings.Contains(msg, "TANAMAN_TIDAK_DITEMUKAN") ||
			strings.Contains(msg, "invalid input syntax for type uuid") {
			return Order{}, fmt.Errorf("%w: produk tidak ditemukan atau belum tersedia di server", ErrValidation)
		}
		return Order{}, err
	}

	var result struct {
		ID           string    `json:"id"`
		Kode         string    `json:"kode"`
		Status       string    `json:"status"`
		Subtotal     float64   `json:"subtotal"`
		BiayaPacking float64   `json:"biaya_packing"`
		Ongkir       float64   `json:"ongkir"`
		FeePlatform  float64   `json:"fee_platform"`
		Total        float64   `json:"total"`
		ExpiresAt    time.Time `json:"expires_at"`
	}
	if err := json.Unmarshal(body, &result); err != nil {
		return Order{}, err
	}

	return Order{
		ID:           result.ID,
		Kode:         result.Kode,
		PembeliID:    params.PembeliID,
		Status:       result.Status,
		Subtotal:     result.Subtotal,
		BiayaPacking: result.BiayaPacking,
		Ongkir:       result.Ongkir,
		FeePlatform:  result.FeePlatform,
		Total:        result.Total,
		AlamatKirim:  params.AlamatKirim,
		Kurir:        params.Kurir,
		Layanan:      params.Layanan,
		EstimasiHari: params.EstimasiHari,
		OpsiPacking:  params.OpsiPacking,
		ExpiresAt:    result.ExpiresAt,
	}, nil
}

const orderSelect = "id,kode,pembeli_id,penjual_id,nama_toko,status,subtotal,biaya_packing,ongkir,fee_platform,total,alamat_kirim,kurir,layanan,estimasi_hari,opsi_packing,no_resi,expires_at,created_at"

func (r *SupabaseRepository) FindPlantOwners(ctx context.Context, plantIDs []string) (map[string]PlantOwnerInfo, error) {
	result := make(map[string]PlantOwnerInfo)
	if len(plantIDs) == 0 {
		return result, nil
	}
	query := url.Values{
		"select": {"id,penjual_id,nama_toko"},
		"id":     {"in.(" + strings.Join(plantIDs, ",") + ")"},
	}
	body, _, err := r.client.Get(ctx, "tanaman", query, "")
	if err != nil {
		return nil, err
	}
	var rows []PlantOwnerInfo
	if err := json.Unmarshal(body, &rows); err != nil {
		return nil, err
	}
	for _, row := range rows {
		result[row.ID] = row
	}
	return result, nil
}

func (r *SupabaseRepository) SetOrderSeller(ctx context.Context, orderID, sellerID, namaToko string) error {
	if sellerID == "" {
		return nil
	}
	payload, err := json.Marshal(map[string]any{
		"penjual_id": sellerID,
		"nama_toko":  namaToko,
	})
	if err != nil {
		return err
	}
	query := url.Values{"id": {"eq." + orderID}}
	_, err = r.client.Write(ctx, http.MethodPatch, "pesanan", query, payload, "return=minimal")
	return err
}

func (r *SupabaseRepository) ListByBuyer(ctx context.Context, buyerID string) ([]Order, error) {
	query := url.Values{
		"select":     {orderSelect},
		"pembeli_id": {"eq." + buyerID},
		"order":      {"created_at.desc"},
		"limit":      {"50"},
	}
	return r.list(ctx, query)
}

func (r *SupabaseRepository) ListBySeller(ctx context.Context, sellerID string) ([]Order, error) {
	query := url.Values{
		"select":     {orderSelect},
		"penjual_id": {"eq." + sellerID},
		"order":      {"created_at.desc"},
		"limit":      {"50"},
	}
	return r.list(ctx, query)
}

func (r *SupabaseRepository) ListAll(ctx context.Context) ([]Order, error) {
	query := url.Values{
		"select": {orderSelect},
		"order":  {"created_at.desc"},
		"limit":  {"50"},
	}
	return r.list(ctx, query)
}

func (r *SupabaseRepository) list(ctx context.Context, query url.Values) ([]Order, error) {
	body, _, err := r.client.Get(ctx, "pesanan", query, "")
	if err != nil {
		return nil, err
	}
	var orders []Order
	if err := json.Unmarshal(body, &orders); err != nil {
		return nil, err
	}
	if err := r.attachItems(ctx, orders); err != nil {
		return nil, err
	}
	return orders, nil
}

func (r *SupabaseRepository) attachItems(ctx context.Context, orders []Order) error {
	if len(orders) == 0 {
		return nil
	}
	ids := make([]string, 0, len(orders))
	for _, o := range orders {
		if o.ID != "" {
			ids = append(ids, o.ID)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	query := url.Values{
		"select":     {"id,pesanan_id,tanaman_id,nama_tanaman,harga,jumlah"},
		"pesanan_id": {"in.(" + strings.Join(ids, ",") + ")"},
	}
	body, _, err := r.client.Get(ctx, "pesanan_item", query, "")
	if err != nil {
		return err
	}
	var allItems []OrderItem
	if err := json.Unmarshal(body, &allItems); err != nil {
		return err
	}
	r.enrichItemPhotos(ctx, allItems)
	byOrder := make(map[string][]OrderItem, len(orders))
	for _, item := range allItems {
		byOrder[item.PesananID] = append(byOrder[item.PesananID], item)
	}
	for i := range orders {
		if items, ok := byOrder[orders[i].ID]; ok {
			orders[i].Items = items
		}
	}
	return nil
}

func (r *SupabaseRepository) FindByID(ctx context.Context, id string) (Order, error) {
	query := url.Values{
		"select": {orderSelect},
		"id":     {"eq." + id},
		"limit":  {"1"},
	}
	orders, err := r.list(ctx, query)
	if err != nil {
		return Order{}, err
	}
	if len(orders) == 0 {
		return Order{}, ErrOrderNotFound
	}
	items, err := r.FindItemsByOrderID(ctx, id)
	if err != nil {
		return Order{}, err
	}
	orders[0].Items = items
	return orders[0], nil
}

func (r *SupabaseRepository) FindItemsByOrderID(ctx context.Context, orderID string) ([]OrderItem, error) {
	query := url.Values{
		"select":     {"id,pesanan_id,tanaman_id,nama_tanaman,harga,jumlah"},
		"pesanan_id": {"eq." + orderID},
	}
	body, _, err := r.client.Get(ctx, "pesanan_item", query, "")
	if err != nil {
		return nil, err
	}
	var items []OrderItem
	if err := json.Unmarshal(body, &items); err != nil {
		return nil, err
	}
	r.enrichItemPhotos(ctx, items)
	return items, nil
}

func (r *SupabaseRepository) enrichItemPhotos(ctx context.Context, items []OrderItem) {
	seen := make(map[string]struct{})
	ids := make([]string, 0, len(items))
	for _, it := range items {
		if it.TanamanID != "" {
			if _, ok := seen[it.TanamanID]; !ok {
				seen[it.TanamanID] = struct{}{}
				ids = append(ids, it.TanamanID)
			}
		}
	}
	if len(ids) == 0 {
		return
	}
	plantQuery := url.Values{
		"select": {"id,foto_tanaman,galeri_foto"},
		"id":     {"in.(" + strings.Join(ids, ",") + ")"},
	}
	plantBody, _, err := r.client.Get(ctx, "tanaman", plantQuery, "")
	if err != nil {
		return
	}
	var plants []struct {
		ID          string   `json:"id"`
		FotoTanaman string   `json:"foto_tanaman"`
		GaleriFoto  []string `json:"galeri_foto"`
	}
	if err := json.Unmarshal(plantBody, &plants); err != nil {
		return
	}
	photoByID := make(map[string]string, len(plants))
	for _, p := range plants {
		photo := strings.TrimSpace(p.FotoTanaman)
		if photo == "" && len(p.GaleriFoto) > 0 {
			photo = strings.TrimSpace(p.GaleriFoto[0])
		}
		if photo != "" {
			photoByID[p.ID] = photo
		}
	}
	for i := range items {
		if photo, ok := photoByID[items[i].TanamanID]; ok {
			items[i].FotoTanaman = photo
		}
	}
}

func (r *SupabaseRepository) CancelAtomic(ctx context.Context, orderID, buyerID string) error {
	_, err := r.client.RPC(ctx, "batal_pesanan", map[string]string{
		"p_pesanan_id": orderID,
		"p_pembeli_id": buyerID,
	})
	return err
}

func (r *SupabaseRepository) UpdateStatus(ctx context.Context, orderID, status string, extra map[string]any) (Order, error) {
	update := map[string]any{
		"status":     status,
		"updated_at": time.Now().UTC(),
	}
	for k, v := range extra {
		update[k] = v
	}
	encoded, err := json.Marshal(update)
	if err != nil {
		return Order{}, err
	}
	query := url.Values{"id": {"eq." + orderID}}
	body, err := r.client.Write(ctx, http.MethodPatch, "pesanan", query, encoded, "return=representation")
	if err != nil {
		return Order{}, err
	}
	var rows []Order
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return Order{}, ErrOrderNotFound
	}
	return rows[0], nil
}

func (r *SupabaseRepository) HasClaim(ctx context.Context, orderID string) (bool, error) {
	query := url.Values{
		"select":     {"id"},
		"pesanan_id": {"eq." + orderID},
		"limit":      {"1"},
	}
	body, _, err := r.client.Get(ctx, "klaim_garansi", query, "")
	if err != nil {
		return false, err
	}
	var rows []struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(body, &rows); err != nil {
		return false, err
	}
	return len(rows) > 0, nil
}

func (r *SupabaseRepository) IsSelfPickupEnabled(ctx context.Context, sellerID string) (bool, error) {
	query := url.Values{
		"select":     {"aktif_ambil_sendiri"},
		"pemilik_id": {"eq." + sellerID},
		"limit":      {"1"},
	}
	body, _, err := r.client.Get(ctx, "toko_profil", query, "")
	if err != nil {
		return false, err
	}
	var rows []struct {
		AktifAmbilSendiri bool `json:"aktif_ambil_sendiri"`
	}
	if err := json.Unmarshal(body, &rows); err != nil {
		return false, err
	}
	if len(rows) == 0 {
		return true, nil
	}
	return rows[0].AktifAmbilSendiri, nil
}

func (r *SupabaseRepository) CreateClaim(ctx context.Context, claim WarrantyClaim) (WarrantyClaim, error) {
	encoded, err := json.Marshal(claim)
	if err != nil {
		return WarrantyClaim{}, err
	}
	body, err := r.client.Write(ctx, http.MethodPost, "klaim_garansi", nil, encoded, "return=representation")
	if err != nil {
		return WarrantyClaim{}, err
	}
	var rows []WarrantyClaim
	if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
		return WarrantyClaim{}, errors.New("gagal menyimpan klaim garansi")
	}
	return rows[0], nil
}

func (r *SupabaseRepository) ReleaseExpired(ctx context.Context) (int, error) {
	body, err := r.client.RPC(ctx, "release_expired_pesanan", map[string]any{})
	if err != nil {
		return 0, err
	}
	count, err := strconv.Atoi(strings.TrimSpace(string(body)))
	if err != nil {
		return 0, nil
	}
	return count, nil
}

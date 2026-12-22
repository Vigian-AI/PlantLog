package pesanan

import (
	"encoding/json"
	"time"
)

const (
	StatusMenungguBayar = "menunggu_bayar"
	StatusDibayar       = "dibayar"
	StatusDiproses      = "diproses"
	StatusDikirim       = "dikirim"
	StatusSelesai       = "selesai"
	StatusDibatalkan    = "dibatalkan"
	StatusKedaluwarsa   = "kedaluwarsa"

	KurirAmbilSendiri = "ambil_sendiri"
)

type Order struct {
	ID           string          `json:"id"`
	Kode         string          `json:"kode"`
	PembeliID    string          `json:"pembeli_id"`
	PenjualID    string          `json:"penjual_id,omitempty"`
	NamaToko     string          `json:"nama_toko,omitempty"`
	Status       string          `json:"status"`
	Subtotal     float64         `json:"subtotal"`
	BiayaPacking float64         `json:"biaya_packing"`
	Ongkir       float64         `json:"ongkir"`
	FeePlatform  float64         `json:"fee_platform"`
	Total        float64         `json:"total"`
	AlamatKirim  json.RawMessage `json:"alamat_kirim"`
	Kurir        string          `json:"kurir,omitempty"`
	Layanan      string          `json:"layanan,omitempty"`
	EstimasiHari string          `json:"estimasi_hari,omitempty"`
	OpsiPacking  string          `json:"opsi_packing,omitempty"`
	NoResi       string          `json:"no_resi,omitempty"`
	ExpiresAt    time.Time       `json:"expires_at"`
	CreatedAt    time.Time       `json:"created_at"`
	Items        []OrderItem     `json:"items,omitempty"`
}

type OrderItem struct {
	ID          string  `json:"id,omitempty"`
	PesananID   string  `json:"pesanan_id,omitempty"`
	TanamanID   string  `json:"tanaman_id,omitempty"`
	NamaTanaman string  `json:"nama_tanaman"`
	FotoTanaman string  `json:"foto_tanaman,omitempty"`
	Harga       float64 `json:"harga"`
	Jumlah      int     `json:"jumlah"`
}

type CheckoutItemInput struct {
	TanamanID string `json:"tanaman_id"`
	Jumlah    int    `json:"jumlah"`
}

type ShippingAddressInput struct {
	Label         string   `json:"label"`
	Penerima      string   `json:"penerima"`
	NoHP          string   `json:"no_hp"`
	AlamatLengkap string   `json:"alamat_lengkap"`
	KodePos       string   `json:"kode_pos,omitempty"`
	AreaID        string   `json:"area_id,omitempty"`
	Latitude      *float64 `json:"latitude,omitempty"`
	Longitude     *float64 `json:"longitude,omitempty"`
}

type ShippingEstimateRequest struct {
	OriginLat  *float64 `json:"origin_lat,omitempty"`
	OriginLng  *float64 `json:"origin_lng,omitempty"`
	DestLat    *float64 `json:"dest_lat,omitempty"`
	DestLng    *float64 `json:"dest_lng,omitempty"`
	WeightGram int      `json:"weight_gram"`
	KurirAktif []string `json:"kurir_aktif,omitempty"`
}

type ShippingEstimateOption struct {
	Kurir      string  `json:"kurir"`
	Layanan    string  `json:"layanan"`
	Label      string  `json:"label"`
	Estimasi   string  `json:"estimasi"`
	Ongkir     float64 `json:"ongkir"`
	JarakKm    float64 `json:"jarak_km"`
	BeratGram  int     `json:"berat_gram"`
}

type CheckoutRequest struct {
	Items            []CheckoutItemInput  `json:"items"`
	AlamatKirim      ShippingAddressInput `json:"alamat_kirim"`
	Kurir            string               `json:"kurir"`
	Layanan          string               `json:"layanan"`
	EstimasiHari     string               `json:"estimasi_hari"`
	OpsiPacking      string               `json:"opsi_packing"`
	Ongkir           float64              `json:"ongkir"`
	MetodePembayaran string               `json:"metode_pembayaran"`
}

type CheckoutResponse struct {
	Order      Order  `json:"pesanan"`
	PaymentURL string `json:"payment_url"`
	Referensi  string `json:"referensi"`
}

type InputResiRequest struct {
	NoResi string `json:"no_resi"`
}

type ClaimRequest struct {
	Catatan   string `json:"catatan"`
	FotoBukti string `json:"foto_bukti"`
}

type WarrantyClaim struct {
	ID        string    `json:"id,omitempty"`
	PesananID string    `json:"pesanan_id"`
	PembeliID string    `json:"pembeli_id"`
	Catatan   string    `json:"catatan"`
	FotoBukti string    `json:"foto_bukti"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at,omitempty"`
}

type UserActor struct {
	UserID string
	Role   string
	Name   string
	Email  string
	Phone  string
}

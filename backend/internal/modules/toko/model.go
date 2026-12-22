package toko

import "time"

type Profile struct {
	ID                string    `json:"id,omitempty"`
	PemilikID         string    `json:"pemilik_id,omitempty"`
	NamaToko          string    `json:"nama_toko"`
	FotoToko          string    `json:"foto_toko,omitempty"`
	AlamatToko        string    `json:"alamat_toko"`
	NoHP              string    `json:"no_hp"`
	JamBuka           string    `json:"jam_buka"`
	RekeningBank      string    `json:"rekening_bank"`
	QRISInfo          string    `json:"qris_info"`
	AktifAmbilSendiri bool      `json:"aktif_ambil_sendiri"`
	CatatanPickup     string    `json:"catatan_pickup"`
	KurirAktif        []string  `json:"kurir_aktif,omitempty"`
	PackingAktif      []string  `json:"packing_aktif,omitempty"`
	EstimasiProses    string    `json:"estimasi_proses,omitempty"`
	UpdatedAt         time.Time `json:"updated_at,omitempty"`
}

type UpdateRequest struct {
	NamaToko          string `json:"nama_toko"`
	FotoToko          string `json:"foto_toko,omitempty"`
	AlamatToko        string `json:"alamat_toko"`
	NoHP              string `json:"no_hp"`
	JamBuka           string `json:"jam_buka"`
	RekeningBank      string `json:"rekening_bank"`
	QRISInfo          string `json:"qris_info"`
	AktifAmbilSendiri bool     `json:"aktif_ambil_sendiri"`
	CatatanPickup     string   `json:"catatan_pickup"`
	KurirAktif        []string  `json:"kurir_aktif,omitempty"`
	PackingAktif      []string  `json:"packing_aktif,omitempty"`
	EstimasiProses    string    `json:"estimasi_proses,omitempty"`
}

type PayoutRequest struct {
	Jumlah         float64 `json:"jumlah"`
	TujuanRekening string  `json:"tujuan_rekening"`
}

type PayoutEntry struct {
	ID             string  `json:"id"`
	PemilikID      string  `json:"pemilik_id,omitempty"`
	Jumlah         float64 `json:"jumlah"`
	TujuanRekening string  `json:"tujuan_rekening"`
	CreatedAt      string  `json:"created_at"`
}

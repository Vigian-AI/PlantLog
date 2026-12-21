package tanaman

type Plant struct {
	ID                 string    `json:"id,omitempty"`
	PenjualID          string    `json:"penjual_id,omitempty"`
	NamaToko           string    `json:"nama_toko,omitempty"`
	NamaTanaman        string    `json:"nama_tanaman"`
	Harga              float64   `json:"harga"`
	StokPot            int       `json:"stok_pot"`
	FotoTanaman        *string   `json:"foto_tanaman,omitempty"`
	GaleriFoto         *[]string `json:"galeri_foto,omitempty"`
	Deskripsi          *string   `json:"deskripsi,omitempty"`
	BeratGram          int       `json:"berat_gram,omitempty"`
	PanjangCM          int       `json:"panjang_cm,omitempty"`
	LebarCM            int       `json:"lebar_cm,omitempty"`
	TinggiCM           int       `json:"tinggi_cm,omitempty"`
	KodeSpesimen       *string   `json:"kode_spesimen,omitempty"`
	Kategori           string    `json:"kategori,omitempty"`
	TingkatKesulitan   string    `json:"tingkat_kesulitan,omitempty"`
	KebutuhanCahaya    *string   `json:"kebutuhan_cahaya,omitempty"`
	FrekuensiSiramHari *int      `json:"frekuensi_siram_hari,omitempty"`
	Aktif              *bool     `json:"aktif,omitempty"`
	Unggulan           bool      `json:"unggulan,omitempty"`
	UrutanUnggulan     int       `json:"urutan_unggulan,omitempty"`
	CreatedAt          string    `json:"created_at,omitempty"`
}

type Profile struct {
	Peran string `json:"peran"`
}

type Response struct {
	Data  any `json:"data"`
	Meta  any `json:"meta"`
	Error any `json:"error"`
}

type PageMeta struct {
	Page  int `json:"page"`
	Limit int `json:"limit"`
	Total int `json:"total"`
}

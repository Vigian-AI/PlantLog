package jurnal

import "time"

type Entry struct {
	ID          string    `json:"id,omitempty"`
	TanamanID   string    `json:"tanaman_id,omitempty"`
	NamaTanaman string    `json:"nama_tanaman,omitempty"`
	PenulisID   string    `json:"penulis_id"`
	Judul       string    `json:"judul"`
	Catatan     string    `json:"catatan"`
	Aktivitas   string    `json:"aktivitas"`
	FotoURL     string    `json:"foto_url,omitempty"`
	DicatatPada time.Time `json:"dicatat_pada"`
	CreatedAt   time.Time `json:"created_at,omitempty"`
	UpdatedAt   time.Time `json:"updated_at,omitempty"`
}

type UpsertRequest struct {
	TanamanID         string `json:"tanaman_id,omitempty"`
	NamaTanaman       string `json:"nama_tanaman,omitempty"`
	Judul             string `json:"judul"`
	Catatan           string `json:"catatan"`
	Aktivitas         string `json:"aktivitas"`
	FotoURL           string `json:"foto_url,omitempty"`
	UpdateFotoTanaman bool   `json:"update_foto_tanaman,omitempty"`
}

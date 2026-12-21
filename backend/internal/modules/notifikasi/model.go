package notifikasi

import "time"

type Notification struct {
	ID          string    `json:"id"`
	UserID      string    `json:"user_id"`
	Kategori    string    `json:"kategori"`
	Judul       string    `json:"judul"`
	Pesan       string    `json:"pesan"`
	ReferensiID string    `json:"referensi_id,omitempty"`
	Route       string    `json:"route,omitempty"`
	Dibaca      bool      `json:"dibaca"`
	CreatedAt   time.Time `json:"created_at"`
}

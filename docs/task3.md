# Audit Lanjutan & Daftar Perbaikan — PlantLog (`task3.md`)

Dokumen ini mencatat hasil audit lanjutan terkait bug, keamanan kepemilikan data, kekurangan schema database, serta pemisahan fitur antara **Pembeli** dan **Penjual**.

---

## 1. Bug & Celah Keamanan yang Harus Diperbaiki

| ID | Prioritas | Area | Masalah | Lokasi | Status |
|---|---|---|---|---|---|
| T3-01 | **Critical** | Keamanan Backend (Tanaman) | `PUT/DELETE /api/v1/tanaman/{id}` hanya memeriksa `peran == 'penjual'`, belum memverifikasi `penjual_id == userID`. | `backend/internal/modules/tanaman/handler.go` | Fixed |
| T3-02 | **Critical** | Keamanan Backend (Jurnal) | `Update` & `Delete` jurnal hanya memeriksa `actor.Role == 'penjual'`, belum memverifikasi `penulis_id == actor.UserID`. | `backend/internal/modules/jurnal/service.go` | Fixed |
| T3-03 | **High** | Klaim Garansi | `klaim_garansi.status` di DB memakai `'diajukan'`, sedangkan `OrderDetailScreen.tsx` mengecek `'menunggu'` untuk tombol Setujui/Tolak penjual. | `frontend/src/modules/pesanan/screens/OrderDetailScreen.tsx`, `orderService.ts` | Fixed |
| T3-04 | **Medium** | Sinkronisasi Backend `kecamatan` & `galeri_foto` | Kolom `alamat.kecamatan` dan `tanaman.galeri_foto` belum dibaca/ditulis oleh handler & model Go. | `backend/internal/modules/alamat/`, `backend/internal/modules/tanaman/` | Fixed |

---

## 2. Kekurangan Schema & RLS (`backend/migrations/`)

| ID | Masalah Schema / RLS | Solusi (`008_rls_and_schema_fixes.sql`) | Status |
|---|---|---|---|
| S3-01 | `klaim_garansi` belum memiliki policy `SELECT` dan `UPDATE` untuk penjual (`pesanan.penjual_id = auth.uid()`). | Tambah policy `klaim_seller_select` dan `klaim_seller_update` pada `public.klaim_garansi`. | Fixed |
| S3-02 | `pesanan` dan `pesanan_item` belum memiliki policy `SELECT` untuk penjual (`penjual_id = auth.uid()`). | Tambah policy `pesanan_seller_read` dan `pesanan_item_seller_read`. | Fixed |
| S3-03 | `percakapan` belum menyimpan `nama_lawan` dan `nama_tanaman` untuk tampilan daftar chat. | Tambah kolom `nama_pembeli`, `nama_penjual`, `nama_tanaman` pada `public.percakapan`. | Fixed |

---

## 3. Pemisahan Fitur Pembeli vs Penjual

| ID | Area | Kondisi Saat Ini | Perbaikan | Status |
|---|---|---|---|---|
| R3-01 | `OrderDetailScreen.tsx` | Tombol **Konfirmasi Pembayaran Diterima** pada `menunggu_bayar` muncul untuk pembeli juga. | Batasi **Konfirmasi Pembayaran Diterima** hanya untuk `isSellerOfOrder`; pembeli hanya melihat **Detail Tagihan** & **Batalkan**. | Fixed |
| R3-02 | `OrderDetailScreen.tsx` | Tombol **Tandai Selesai** pada status `dikirim` muncul untuk penjual juga. | Batasi **Tandai Selesai** pada status `dikirim` hanya untuk pembeli (`!isSellerOfOrder`). | Fixed |
| R3-03 | `ProfileScreen.tsx` | Menu **Unggah Foto (Media)** tampil di profil pembeli. | Tampilkan menu **Unggah Foto (Media)** hanya ketika `hasStore === true` (di bagian menu toko). | Fixed |

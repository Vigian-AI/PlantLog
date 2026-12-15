# Analisis Gap & Daftar Task PlantLog

Dokumen ini disusun berdasarkan perbandingan antara spesifikasi di [`docs/brief.md`](./brief.md) & [`docs/PRD.md`](./PRD.md) dengan kondisi implementasi kode saat ini di `backend/` dan `frontend/`.

---

## 1. Ringkasan Kondisi Saat Ini (Sudah Dibuat)

### Database (`backend/migrations/`)
- `001_catalog.sql`: Tabel `profiles` (terhubung ke `auth.users` + trigger `handle_new_user`), tabel `tanaman`, indeks, dan RLS dasar.
- `002_auth_alamat_wishlist.sql`: Tabel `alamat` (termasuk `is_toko`), `wishlist`, serta RLS.
- `002_transaksi_pesanan_pembayaran.sql`: Tabel `pesanan`, `pesanan_item`, `pembayaran`, `klaim_garansi`, serta RPC `checkout_pesanan`.
- `003_jurnal_toko.sql`: Tabel `jurnal_tanaman` dan `toko_profil` (`pemilik_id` unique).
- `004_multi_store_unified_user.sql`: Kolom `penjual_id` & `nama_toko` pada `tanaman` dan `pesanan` untuk mendukung multi-toko dan unified user.

### Backend (`backend/`)
- Platform: `config`, `database` (`pgxpool`), `supabase` REST client, `httpx` (CORS, Recover, RequestID, RequestLogger, RateLimiter), `logger`, `scheduler`, `auth` actor resolver, `Dockerfile`.
- Modul `auth`: Verifikasi JWT/JWKS Supabase, `GET/PUT /api/v1/me`.
- Modul `alamat`: `GET/POST/PUT/DELETE /api/v1/alamat[/{id}]` (termasuk alamat toko `is_toko`).
- Modul `media`: `POST /api/v1/media/upload` (validasi JPEG/PNG/WebP maks 5 MB, UUID filename, upload ke bucket Supabase Storage).
- Modul `tanaman`: `GET/POST/PUT/DELETE /api/v1/tanaman[/{id}]` (termasuk `penjual_id` & `nama_toko`).
- Modul `toko`: `GET /api/v1/toko`, `GET /api/v1/toko/saya`, `POST /api/v1/toko/buka` (aktivasi toko oleh user mana pun), `PUT /api/v1/toko`.
- Modul `jurnal`: `GET/POST/PUT/DELETE /api/v1/jurnal[/{id}]`.
- Modul `pesanan` & `pembayaran`:
  - `POST /api/v1/pesanan` (checkout atomik, anti self-order, pemisahan pesanan per toko, hitung ulang di server).
  - `GET /api/v1/pesanan?scope=pembeli|toko`, `GET /api/v1/pesanan/{id}` (scoping per `pembeli_id` atau `penjual_id`).
  - `POST /.../batal`, `POST /.../konfirmasi-bayar`, `PUT /.../proses`, `PUT /.../resi`, `POST /.../selesai`, `POST /.../klaim`.
  - Midtrans provider + `POST /api/v1/webhook/pembayaran` + scheduler kedaluwarsa.

### Frontend (`frontend/`)
- Setup Expo + TypeScript + Expo Router + NativeWind v4 + Tailwind CSS v3 + tema terang/gelap (`dark:`) + layout responsif ponsel & tablet (`useResponsive`) di seluruh 23 screen.
- Modul `auth`: `LoginScreen`, `RegisterScreen`, `ProfileScreen` (dengan CTA **Buka Toko Sekarang** / **Dashboard Toko Saya**), `AlamatListScreen`, `AlamatFormScreen`, `StoreAddressScreen`.
- Modul `media`: `MediaUploadScreen` + `ImagePickerField` (kamera, galeri, kompresi).
- Modul `tanaman`: `CatalogScreen` (search, filter kesulitan, wishlist lokal, blokir self-order `"Produk Toko Anda"`), `PlantDetailScreen`, `AddPlantScreen`.
- Modul `toko`: `BukaTokoScreen` (`/toko/buka`), `TokoScreen`, `IdentitasTokoScreen`, `KanalPembayaranScreen`, `PengambilanTokoScreen`, `ManajemenProdukScreen`, `DompetPenjualanScreen`, `LaporanPenjualanScreen`.
- Modul `pesanan` & `pembayaran`: `cartStore` (multi-toko + blokir self-order), `CheckoutScreen` (pengelompokan per toko ala Shopee), `PaymentScreen` (Midtrans WebView & konfirmasi manual), `OrderListScreen` (switcher **Belanjaan Saya** vs **Penjualan Toko**), `OrderDetailScreen` (resi, lacak, selesai, klaim garansi).
- Modul `jurnal`: `JurnalScreen`, `JurnalDetailScreen`.

---

## 2. Analisis Gap & Backlog Berikutnya (Pemisahan UI/UX Personal vs Toko & Integrasi Lanjutan)

### A. Perombakan UI/UX Marketplace Personal vs Dashboard Toko (Prioritas Utama)
- [ ] **Backend Etalase Toko**:
  - [ ] Tambah `GET /api/v1/toko/{pemilikId}` untuk melihat profil toko publik milik penjual lain.
  - [ ] Tambah filter `penjual_id` pada `GET /api/v1/tanaman?penjual_id={pemilikId}` agar etalase hanya memuat produk toko tersebut.
  - [ ] Ketatkan cek kepemilikan `penjual_id == actor.UserID` pada `PUT/DELETE /api/v1/tanaman/{id}` dan `PUT/DELETE /api/v1/jurnal/{id}`.
- [ ] **Katalog Utama sebagai Marketplace Pembeli (`CatalogScreen.tsx`)**:
  - [ ] Hapus panel POS kasir *"Ringkasan Pesanan / Catat Pesanan"* dari sisi kanan tablet & bar *"Catat Pesanan"* dari katalog belanja.
  - [ ] Ubah header dari identitas 1 toko menjadi header marketplace (*"PlantLog · Jelajah Tanaman"*), dengan ikon **Keranjang** (badge jumlah item) di header.
  - [ ] Hapus tombol `+ Produk` dari header katalog belanja; pindahkan ke workspace **Toko Saya**.
  - [ ] Ubah label tombol produk menjadi **`+ Keranjang`** dan buat nama toko di kartu produk dapat diklik menuju Etalase Toko.
- [ ] **Halaman Etalase Toko Lain (`/toko/etalase/[pemilikId]`)**:
  - [ ] Tampilkan profil toko penjual lain (nama, alamat/kota, jam buka, status pickup) + daftar produk khusus toko tersebut + pencarian internal toko.
- [ ] **Pemisahan `PlantDetailScreen.tsx`**:
  - [ ] Fokus pada tampilan pembeli (galeri, harga, stok, kartu **Kunjungi Toko**, deskripsi, `+ Keranjang` / `Beli Sekarang`).
  - [ ] Pindahkan aksi edit/hapus/kelola foto produk khusus ke halaman **Manajemen Produk** penjual (`/toko/produk`).
- **Transformasi `TokoScreen.tsx` menjadi Dashboard Penjual (Seller Hub) & Mode DANA Bisnis:**
  - [ ] Tampilkan ringkasan cepat: Pesanan Masuk perlu diproses/kirim, jumlah produk aktif, saldo dompet.
  - [ ] Tampilkan menu operasional (**Pesanan Masuk**, **Produk Saya**, **Jurnal Kebun**, **Dompet**, **Laporan**) serta link ke **Pengaturan Toko** (`identitas`, `alamat toko`, `pembayaran`, `pengambilan`).
  - [ ] Tambahkan switcher **Mode Personal ↔ Mode Toko (ala DANA Bisnis)** yang menyimpan preferensi mode (`'personal' | 'toko'`) ke **local storage** (`AsyncStorage` / `localStorage`); saat buka app atau login kembali dengan mode `'toko'` & `hasStore === true`, langsung arahkan ke `/toko`.

### B. Integrasi Lanjutan (Fase 2 & 3)
- [ ] **Backend**:
  - [ ] Modul `keranjang`: persistensi DB `GET/POST/PUT/DELETE /api/v1/keranjang[/{tanaman_id}]`.
  - [ ] Modul `wishlist`: persistensi DB `GET/POST/DELETE /api/v1/wishlist[/{tanaman_id}]` + pemicu notifikasi restock.
  - [ ] Modul `pengiriman`: adaptor Biteship / RajaOngkir untuk `POST /api/v1/ongkir/estimasi` & `GET /api/v1/pesanan/{id}/lacak`.
  - [ ] Filter & sort lengkap di `GET /api/v1/tanaman` (harga min/max, stok tersedia, urutan harga/terbaru).
- [ ] **Frontend**:
  - [ ] Sinkronkan `wishlist` dan `keranjang` ke API backend (tidak hanya state lokal).
  - [ ] Integrasikan pilihan alamat dari Buku Alamat & estimasi ongkir real-time di `CheckoutScreen`.
  - [ ] Lengkapi filter & urutkan di `CatalogScreen` (harga, stok, kesulitan).

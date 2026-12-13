# Analisis Gap & Daftar Task PlantLog

Dokumen ini disusun berdasarkan perbandingan antara spesifikasi di [`docs/brief.md`](./brief.md) dengan kondisi implementasi kode saat ini di `backend/` dan `frontend/`.

---

## 1. Ringkasan Kondisi Saat Ini (Sudah Dibuat)

### Database (`backend/migrations/001_catalog.sql`)
- Tabel `profiles` (terhubung ke `auth.users` + trigger `handle_new_user`) dan kebijakan RLS `profiles_read_own`.
- Tabel `tanaman` (kolom katalog, dimensi, berat, dan atribut perawatan) + indeks + kebijakan RLS `tanaman_read_active`.

### Backend (`backend/`)
- Konfigurasi dasar (`internal/config/config.go`), klien HTTP Supabase (`internal/platform/supabase/client.go`), dan entry point `cmd/api/main.go`.
- Modul `tanaman` (`handler.go`, `model.go`, `handler_test.go`):
  - `GET /health`
  - `GET /api/v1/tanaman` (pencarian `ilike`, sort dasar, pagination `page`/`limit`)
  - `GET /api/v1/tanaman/{id}`
  - `POST`, `PUT`, `DELETE /api/v1/tanaman` (dengan validasi Bearer token Supabase Auth & peran `penjual`; `DELETE` menonaktifkan `aktif=false`).

### Frontend (`frontend/`)
- Setup Expo + TypeScript + Expo Router + NativeWind v4 + Tailwind CSS v3 (`tailwind.config.js`, `global.css`, `babel.config.js`, `metro.config.js`).
- Tema warna dasar (`src/shared/theme/colors.ts`) dan font (`Fraunces`, `IBM Plex Mono`, `Karla`).
- Layar tunggal `CatalogScreen.tsx` (grid 2 kolom, search bar, filter kesulitan lokal, toggle wishlist masih di state lokal/memori, dan fallback `previewPlants.ts` jika `EXPO_PUBLIC_API_URL` kosong).

---

## 2. Analisis Yang Belum Dibuat (Berdasarkan `docs/brief.md`)

### A. Database & Storage (Supabase)
- [ ] Migrasi tabel **Fase 1 & 3**: `alamat`, `wishlist`, `jurnal_tanaman` beserta RLS-nya.
- [x] Migrasi tabel **Fase 2**: `keranjang_item`, `pesanan`, `pesanan_item`, `pembayaran` beserta RLS-nya (`002_transaksi_pesanan_pembayaran.sql` untuk `pesanan`, `pesanan_item`, `pembayaran`, `klaim_garansi`).
- [ ] Setup bucket Supabase Storage: `foto-tanaman` (public read) dan `foto-jurnal` (foto jurnal & bukti klaim garansi).

### B. Backend (Golang Modular Monolith)
- [ ] **Refaktor Arsitektur & Platform:**
  - [ ] Pisahkan modul menjadi `handler.go`, `service.go`, `repository.go`, `model.go`, `module.go` (saat ini `tanaman` masih menaruh semua logika di `handler.go`).
  - [ ] Tambahkan `internal/platform/database` (koneksi `pgx` langsung untuk transaksi database & row-level locking stok), `httpx`, `logger`, `scheduler`, dan `internal/shared`.
  - [ ] Middleware CORS dan rate limiting dasar (khusus login/checkout).
  - [ ] `Dockerfile` untuk deployment.
- [ ] **Fase 1 yang belum ada:**
  - [ ] Modul `auth`: middleware verifikasi JWT & peran, `GET/PUT /api/v1/me`.
  - [ ] Modul `alamat`: `GET/POST/PUT/DELETE /api/v1/alamat[/{id}]` (termasuk `is_toko` untuk alamat asal pengiriman).
  - [ ] Modul `media`: `POST /api/v1/media/upload` (multipart upload ke Supabase Storage, validasi `jpeg/png/webp`, maks 5 MB, nama file UUID).
  - [ ] Wishlist di `tanaman`: `GET/POST/DELETE /api/v1/wishlist[/{tanaman_id}]`.
- [ ] **Fase 2 (Transaksi) — belum ada:**
  - [ ] Modul `keranjang`: `GET/POST/PUT/DELETE /api/v1/keranjang[/{tanaman_id}]` + validasi stok.
  - [ ] Modul `pengiriman`: interface `OngkirProvider` + adaptor Biteship / RajaOngkir (Komerce), `POST /api/v1/ongkir/estimasi`, input resi (`PUT /api/v1/pesanan/{id}/resi`), lacak (`GET /api/v1/pesanan/{id}/lacak`).
  - [x] Modul `pembayaran`: interface `PaymentProvider` + adaptor Midtrans (sandbox), `POST /api/v1/webhook/pembayaran` (verifikasi signature, idempoten, simpan raw `payload`).
  - [x] Modul `pesanan`:
    - [x] `POST /api/v1/pesanan` (checkout dalam 1 transaksi DB: lock & kurangi `stok_pot`, hitung ulang harga/ongkir/packing/total di server, snapshot `alamat_kirim` & `pesanan_item`, set `expires_at`, buat transaksi gateway).
    - [x] `GET /api/v1/pesanan`, `GET /api/v1/pesanan/{id}`.
    - [x] `POST /api/v1/pesanan/{id}/batal`, `PUT /api/v1/pesanan/{id}/proses`, `POST /api/v1/pesanan/{id}/selesai`.
    - [x] Background scheduler/job untuk mengubah pesanan `menunggu_bayar` yang melewati `expires_at` menjadi `kedaluwarsa` dan mengembalikan stok.
- [ ] **Fase 3 (Fitur Pembeda) — belum ada:**
  - [ ] Modul `jurnal`: `GET/POST/PUT/DELETE /api/v1/jurnal[/{id}]`.
  - [x] Klaim garansi tiba selamat: `POST /api/v1/pesanan/{id}/klaim` (dengan foto bukti).
  - [ ] Filter & pengurutan lengkap di `GET /api/v1/tanaman` (harga, stok, tingkat kesulitan).
  - [ ] Pemicu notifikasi restock wishlist saat stok berubah dari `0` menjadi `> 0`.
- [x] **Pengujian Backend (modul `pesanan` & `pembayaran`):**
  - [x] Unit test service & handler (penguncian stok, perhitungan total checkout, idempotensi webhook, otorisasi peran).

### C. Frontend (React Native / Expo)
- [ ] **Fondasi, Dependensi & Shared UI:**
  - [ ] Pasang paket yang dibutuhkan: `@supabase/supabase-js`, `@tanstack/react-query`, `expo-image-picker`, `react-native-webview`, `expo-notifications`, `zustand` (opsional).
  - [ ] Buat `src/core/api/` (klien HTTP dengan base URL, injeksi JWT otomatis, error handling) dan `src/core/supabase/` (klien auth anon).
  - [ ] Ekstrak komponen `src/shared/ui/` (`Screen`, `Button`, `Input`, `Card`, `Badge`, `EmptyState`, `Skeleton`) dan util `src/shared/lib/` (`cn()`, `rupiah()`).
  - [ ] Dukungan mode gelap (`dark:`) dan `userInterfaceStyle: "automatic"` di `app.json`.
- [ ] **Fase 1 yang belum ada:**
  - [ ] Modul `auth`: Layar Login & Registrasi, penyimpanan sesi aman, guard navigasi berbasis peran, layar Profil & Buku Alamat, serta layar Pengaturan Toko (alamat asal pengiriman penjual).
  - [ ] Modul `media`: alur kamera & galeri (`expo-image-picker`, penanganan izin, pratinjau, kompresi, upload ke `POST /media/upload`).
  - [ ] Kelengkapan `tanaman`:
    - [ ] Layar **Detail Tanaman** (foto, harga, stok, deskripsi, **kartu perawatan**, tombol tambah ke keranjang & wishlist).
    - [ ] Layar **Kelola Tanaman (Penjual)** (daftar + form tambah/ubah/hapus dengan kamera/galeri).
    - [ ] Sinkronisasi **Wishlist** ke API backend + layar Wishlist.
    - [ ] Pencarian dengan debounce ±400 ms ke API & pagination.
- [ ] **Fase 2 (Transaksi) — belum ada:**
  - [ ] Modul `keranjang`: Layar Keranjang (ubah jumlah, hapus item, validasi stok).
  - [ ] Modul `pengiriman`: Pilih alamat, pilih kurir/layanan (tarif + estimasi lama kirim), opsi packing tambahan (kayu/kardus).
  - [x] Modul `pesanan`:
    - [x] Layar Checkout (rincian subtotal, packing, ongkir, total dari server).
    - [x] Layar Riwayat & Detail Pesanan Pembeli (status, resi, lacak, batal, konfirmasi selesai).
    - [x] Layar Daftar Pesanan Masuk Penjual (proses pesanan, input nomor resi).
  - [x] Modul `pembayaran`: WebView payment gateway, hitung mundur `expires_at`, dan layar status pembayaran (verifikasi status ke backend).
- [ ] **Fase 3 (Fitur Pembeda) — belum ada:**
  - [ ] Modul `jurnal`: Layar Timeline Jurnal Tanaman + form entri foto perkembangan (kamera/galeri).
  - [x] Form/layar **Klaim Garansi Tiba Selamat** dari detail pesanan (unggah foto bukti).
  - [ ] Filter & urutkan lengkap di Katalog (harga, stok, tingkat kesulitan).
  - [x] Integrasi `expo-notifications` untuk restock wishlist dan update status pesanan.

---

## 3. Pembagian Pekerjaan untuk 3 Orang (Indah, Vigian, Wahyu — Full-Stack Backend & Frontend)

Setiap anggota tim mengerjakan **Backend (Golang + Supabase)** sekaligus **Frontend (React Native / Expo + NativeWind)** secara *vertical slice* sesuai batas modul di modular monolith.

---

### 1. Indah — Auth, Profil/Alamat, Media, & Fondasi App
**Fokus:** Fondasi sistem, autentikasi, manajemen alamat, upload foto, dan komponen UI bersama.

**Backend (Golang + Supabase):**
- Buat migrasi `002_auth_alamat_wishlist.sql` (tabel `alamat`, `wishlist` + RLS) dan siapkan bucket Storage `foto-tanaman` & `foto-jurnal`.
- Tambahkan fondasi platform: `internal/platform/database` (`pgx` pool), `httpx`, `logger`, middleware CORS & rate limiting, serta `Dockerfile`.
- Modul `auth`: middleware verifikasi JWT Supabase, role guard (`pembeli`/`penjual`), `GET/PUT /api/v1/me`.
- Modul `alamat`: `GET/POST/PUT/DELETE /api/v1/alamat[/{id}]` (termasuk `is_toko` untuk alamat asal pengiriman).
- Modul `media`: `POST /api/v1/media/upload` (validasi `jpeg/png/webp` maks 5 MB, generate UUID, upload ke Supabase Storage).

**Frontend (React Native / Expo):**
- Pasang dependensi (`@supabase/supabase-js`, `@tanstack/react-query`, `expo-image-picker`, `react-native-webview`, `expo-notifications`).
- Buat fondasi `src/core/api/` (HTTP client + token otomatis), `src/core/supabase/`, `src/shared/lib/` (`cn()`, `rupiah()`), `src/shared/ui/` (`Screen`, `Button`, `Input`, `Card`, `Badge`, `EmptyState`, `Skeleton`), dan setup mode gelap (`dark:`).
- Modul `auth`: Layar Login & Registrasi, guard sesi, Profil, Buku Alamat, dan Pengaturan Alamat Toko (penjual).
- Modul `media`: helper & komponen kamera/galeri (`expo-image-picker`, izin, pratinjau, kompresi, upload ke `/media/upload`).

---

### 2. Vigian — Katalog Lanjutan, Keranjang, Ongkir, & Jurnal Tanaman
**Fokus:** Pengalaman belanja sebelum checkout (katalog, wishlist, keranjang, ongkir) dan fitur pembeda jurnal.

**Backend (Golang + Supabase):**
- Buat migrasi tabel `keranjang_item` dan `jurnal_tanaman` beserta RLS-nya.
- Refaktor modul `tanaman` ke struktur `handler.go`, `service.go`, `repository.go`, `model.go`, `module.go`.
- Lengkapi `tanaman`: endpoint `GET/POST/DELETE /api/v1/wishlist[/{tanaman_id}]` serta filter & sort lengkap (harga, stok, tingkat kesulitan).
- Modul `keranjang`: `GET/POST/PUT/DELETE /api/v1/keranjang[/{tanaman_id}]` + validasi stok.
- Modul `pengiriman`: interface `OngkirProvider` + adaptor Biteship / RajaOngkir, `POST /api/v1/ongkir/estimasi`, input resi (`PUT /api/v1/pesanan/{id}/resi`), lacak (`GET /api/v1/pesanan/{id}/lacak`).
- Modul `jurnal`: `GET/POST/PUT/DELETE /api/v1/jurnal[/{id}]` + pemicu restock wishlist.

**Frontend (React Native / Expo):**
- Lengkapi modul `tanaman`: Layar Detail Tanaman (+ Kartu Perawatan), Form CRUD Penjual (pakai modul `media`), Wishlist terhubung API + layar Wishlist, pencarian debounce ±400 ms & filter/sort lengkap.
- Modul `keranjang`: Layar Keranjang (ubah jumlah, hapus item, validasi stok).
- Modul `pengiriman`: Pilih alamat kirim, pilih kurir/layanan (tarif + estimasi lama kirim), opsi packing tambahan (kayu/kardus).
- Modul `jurnal`: Layar Timeline Jurnal Tanaman + form entri foto perkembangan (kamera/galeri).

---

### 3. Wahyu — Checkout, Pesanan, Payment Gateway, & Garansi
**Fokus:** Alur transaksi inti (checkout, pembayaran Midtrans, webhook, status pesanan, scheduler stok) dan klaim garansi.

**Backend (Golang + Supabase):**
- Buat migrasi tabel `pesanan`, `pesanan_item`, dan `pembayaran` beserta RLS-nya.
- Modul `pembayaran`: interface `PaymentProvider` + adaptor Midtrans (sandbox), `POST /api/v1/webhook/pembayaran` (verifikasi signature, idempoten, simpan raw `payload`).
- Modul `pesanan`:
  - `POST /api/v1/pesanan` (checkout dalam 1 transaksi DB `pgx`: row locking & kurangi `stok_pot`, hitung ulang harga/ongkir/packing/total di server, snapshot `alamat_kirim` & `pesanan_item`, set `expires_at`).
  - `GET /api/v1/pesanan`, `GET /api/v1/pesanan/{id}`, `POST /.../batal`, `PUT /.../proses`, `POST /.../selesai`.
  - Background scheduler/job pelepas stok untuk pesanan `menunggu_bayar` yang melewati `expires_at`.
- Endpoint klaim garansi tiba selamat: `POST /api/v1/pesanan/{id}/klaim` (dengan foto bukti).
- Unit test service (penguncian stok, perhitungan total checkout, idempotensi webhook).

**Frontend (React Native / Expo):**
- Modul `pesanan`:
  - Layar Checkout (rincian subtotal, packing, ongkir, total dari server).
  - Layar Riwayat & Detail Pesanan Pembeli (status, resi, lacak, batal, konfirmasi diterima).
  - Layar Daftar Pesanan Masuk Penjual (proses pesanan, input nomor resi).
  - Form/layar Klaim Garansi Tiba Selamat (unggah foto bukti).
- Modul `pembayaran`: WebView payment gateway, hitung mundur `expires_at`, dan layar status pembayaran (verifikasi status ke backend).
- Integrasi `expo-notifications` untuk update status pesanan dan notifikasi restock.

---

### Catatan Koordinasi Tim
- **Minggu 1 (Fondasi & Fase 1):** Indah menyiapkan fondasi backend (`pgx`, `auth`, `media`, `alamat`) dan fondasi frontend (`core/`, `shared/ui/`, login); Vigian menyiapkan refaktor `tanaman`, `wishlist`, `keranjang`, dan layar Detail/Form Tanaman; Wahyu menyiapkan skema transaksi DB dan adaptor Midtrans sandbox.
- **Minggu 2 (Fase 2 Transaksi):** Vigian menyelesaikan `pengiriman` (estimasi ongkir & resi) + UI keranjang/ongkir; Wahyu menyelesaikan `pesanan` (checkout transaksional + webhook via tunnel HTTPS) + UI checkout/WebView bayar/pesanan; Indah membantu review integrasi dan melengkapi `Dockerfile`.
- **Minggu 3 (Fase 3 & Pengujian Akhir):** Vigian menyelesaikan modul & UI `jurnal`; Wahyu menyelesaikan klaim garansi, notifikasi, dan unit test transaksi; bersama-sama melakukan uji end-to-end iOS & Android.

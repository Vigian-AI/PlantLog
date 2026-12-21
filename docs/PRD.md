# Product Requirements Document (PRD): PlantLog

**Versi:** 4.0 (Unified User Marketplace & Toko Saya)  
**Tanggal:** 15 Desember 2026  
**Platform:** Mobile & Tablet (iOS, Android, Web via React Native Expo) + Backend Golang + Supabase  

---

## 1. Visi & Latar Belakang Produk

**PlantLog** adalah aplikasi marketplace dan dokumentasi perawatan tanaman hias rumahan. Sebelumnya aplikasi dirancang untuk skenario **toko tunggal (POS penjual)** di mana satu admin menjual ke banyak pembeli.

Pada versi 4.0, konsep diubah menjadi **Unified User Marketplace (seperti Shopee/Tokopedia khusus tanaman hias)**:
- Setiap pengguna yang mendaftar otomatis berperan sebagai **Akun Personal (Pembeli)** yang dapat menjelajah katalog dari berbagai toko, mengunjungi etalase toko lain, dan berbelanja lintas toko dalam satu keranjang.
- Setiap pengguna juga dapat mengaktifkan tokonya sendiri melalui alur **"Buka Toko"** (1 user : 1 toko) untuk menjual tanaman, mencatat jurnal kebun, memproses pesanan masuk, dan memantau dompet/laporan penjualan — **tanpa kehilangan kemampuan berbelanja dari toko lain**.

---

## 2. Tujuan & Prinsip Desain

1. **Pemisahan Jelas antara Mode Belanja (Personal) dan Mode Jualan (Toko Saya)**:
   - Katalog utama fokus pada pengalaman **pembeli** (menjelajah, mencari, melihat toko penjual, memasukkan ke keranjang), bukan kasir/POS toko tunggal.
   - Operasional penjual (kelola produk, pesanan masuk, jurnal kebun, dompet, laporan, pengaturan toko) berada di workspace **Toko Saya** (`/toko`).
2. **Belanja Multi-Toko ala Shopee**:
   - Pembeli dapat mencampur tanaman dari beberapa toko dalam satu keranjang dan satu alur checkout.
   - Sistem secara otomatis memecah transaksi menjadi satu pesanan per toko.
3. **Integritas Transaksi (Anti Self-Order)**:
   - Pemilik toko dilarang membeli atau melakukan checkout terhadap produk dari tokonya sendiri, baik di UI maupun divalidasi di backend.
4. **Responsif Mobile & Tablet**:
   - Seluruh layar mendukung ponsel dan tablet secara adaptif (grid multi-kolom, split-view 2 kolom, lebar kontainer optimal).

---

## 3. Pengguna & Hak Akses

| Kondisi Akun | Kemampuan | Batasan |
|---|---|---|
| **Tamu (Belum Login)** | Melihat katalog publik, detail tanaman, etalase toko | Harus login untuk checkout, wishlist tersimpan, alamat, atau buka toko |
| **Akun Personal (Sudah Login, Belum Buka Toko)** | Semua akses Tamu + Keranjang multi-toko, Checkout, Bayar, Lacak **Belanjaan Saya**, Klaim Garansi, Buku Alamat, Wishlist, **Buka Toko** | Tidak bisa mengakses Manajemen Produk, Jurnal Penjual, Dompet, atau Pesanan Masuk |
| **Akun dengan Toko Aktif (Pembeli + Penjual)** | Semua hak Akun Personal + Dashboard Toko, CRUD Produk Toko, Jurnal Kebun, Proses **Penjualan Toko** & Input Resi, Dompet & Laporan, Pengaturan Toko | **Tidak boleh** membeli/checkout tanaman milik tokonya sendiri |

---

## 4. Alur Pengguna Utama (User Journeys)

### 4.1. Belanja Lintas Toko (Personal)
1. Pengguna membuka tab **Katalog** -> melihat daftar tanaman dari berbagai toko (masing-masing kartu menampilkan nama toko).
2. Pengguna dapat:
   - Tap kartu/foto tanaman -> masuk ke **Detail Tanaman** (melihat galeri foto, kartu perawatan, deskripsi, info toko + tombol **Kunjungi Toko**, tombol `+ Keranjang`).
   - Tap nama toko -> masuk ke **Etalase Toko** (`/toko/etalase/[pemilikId]`) untuk melihat profil toko penjual tersebut beserta seluruh daftar produknya.
   - Tap **`+ Keranjang`** -> item masuk ke keranjang belanja.
3. Pengguna membuka **Keranjang / Checkout**:
   - Item dikelompokkan per toko (header nama toko + subtotal masing-masing).
   - Pengguna mengisi/memilih alamat kirim, opsi kurir/ambil sendiri, packing, dan metode pembayaran.
   - Saat konfirmasi, sistem membuat **1 pesanan per toko** secara atomik (stok berkurang di server) dan mengarahkan ke halaman pembayaran (jika 1 pesanan) atau daftar **Belanjaan Saya** (jika multi-toko).

### 4.2. Aktivasi "Buka Toko"
1. Pengguna membuka tab **Profil** atau **Toko** -> memilih **"Buka Toko Sekarang"**.
2. Mengisi formulir identitas toko: Nama Toko, Alamat Kebun/Toko, Nomor HP, dan Jam Operasional.
3. Submit -> memanggil `POST /api/v1/toko/buka` -> profil toko dibuat dan status toko pengguna langsung aktif tanpa perlu login ulang.

### 4.3. Operasional Penjual & Mode Toko (ala DANA Bisnis)
1. Pengguna membuka tab **Toko** atau mengaktifkan toggle **Mode Toko** -> masuk ke **Dashboard Toko** (`/toko`):
   - Melihat ringkasan pesanan masuk yang perlu diproses/dikirim, jumlah produk aktif, dan saldo dompet.
2. Pilihan mode (`personal` vs `toko`) disimpan di **local storage** perangkat (`AsyncStorage` / `localStorage`).
3. Ketika pengguna membuka ulang aplikasi atau **login kembali**:
   - Jika preferensi di local storage adalah `toko` dan akun memiliki toko aktif (`hasStore === true`), aplikasi **langsung mengarahkan ke workspace Toko** (`/toko`), bukan ke Katalog Personal.
   - Pengguna tetap dapat berpindah kembali ke **Mode Personal** kapan saja melalui switcher di Dashboard Toko / Profil.
4. Di dalam Mode Toko, pengguna mengakses menu operasional:
   - **Produk Saya**: tambah/ubah/nonaktifkan tanaman milik tokonya (`penjual_id = user.id`).
   - **Pesanan Masuk**: daftar pesanan di mana `penjual_id = user.id` (konfirmasi pembayaran manual, proses pesanan, input resi, atau serahkan pesanan Ambil Sendiri).
   - **Jurnal Kebun**: mencatat perkembangan/perawatan tanaman milik tokonya.
   - **Dompet & Laporan**: melihat omzet dan penarikan dana toko.
   - **Pengaturan Toko**: identitas, alamat asal pengiriman, kanal pembayaran, dan opsi ambil sendiri.

---

## 5. Spesifikasi Fungsional & Aturan Bisnis

### FR-1: Katalog Marketplace (Pembeli)
- **FR-1.1:** Katalog menampilkan tanaman aktif dari semua toko dengan badge/label nama toko.
- **FR-1.2:** Pencarian nama tanaman (debounce ±400 ms) dan filter kategori jenis tanaman (`Semua`, `Daun Hias`, `Sukulen & Kaktus`, `Tanaman Gantung`, `Berbunga`, serta `Wishlist`).
- **FR-1.3:** Tidak ada panel POS kasir (*"Catat Pesanan"*) di layar katalog utama; digantikan ikon **Keranjang** dengan badge jumlah item.
- **FR-1.4:** Produk milik toko pengguna sendiri ditandai **"Produk Toko Anda"** dan tombol `+ Keranjang` dinonaktifkan.

### FR-2: Etalase Toko Lain (`/toko/etalase/[pemilikId]`)
- **FR-2.1:** Menampilkan nama toko, alamat/kota, jam buka, dan dukungan ambil sendiri.
- **FR-2.2:** Menampilkan daftar tanaman aktif yang hanya dimiliki oleh `pemilikId` tersebut (`GET /api/v1/tanaman?penjual_id={pemilikId}`).

### FR-3: Keranjang & Checkout Multi-Toko
- **FR-3.1:** Keranjang menyimpan `tanaman_id`, `penjual_id`, `nama_toko`, harga, dan jumlah.
- **FR-3.2:** Halaman Checkout mengelompokkan item berdasarkan `penjual_id` dan menampilkan subtotal per toko serta total keseluruhan.
- **FR-3.3:** Backend (`POST /api/v1/pesanan`) menolak jika `tanaman.penjual_id == actor.UserID` (anti self-order) atau jika satu request checkout mencampur beberapa `penjual_id`.

### FR-4: Pesanan Dual-Scope
- **FR-4.1:** Halaman **Pesanan** memiliki dua tab scope:
  - **Belanjaan Saya (`scope=pembeli`)**: pesanan di mana `pembeli_id == user.id`.
  - **Penjualan Toko (`scope=toko`)**: tampil jika `hasStore == true`, menampilkan pesanan di mana `penjual_id == user.id`.
- **FR-4.2:** Aksi status divalidasi per peran pada pesanan tersebut (pembeli: batal, selesaikan dikirim, klaim garansi; penjual: konfirmasi bayar, proses, input resi).

### FR-5: Buka Toko, Mode Toko Persisten (ala DANA Bisnis), & Kepemilikan Data
- **FR-5.1:** `POST /api/v1/toko/buka` dapat dipanggil oleh setiap user terautentikasi.
- **FR-5.2:** Setiap produk (`tanaman`), jurnal (`jurnal_tanaman`), dan profil toko (`toko_profil`) terikat ke ID pemiliknya dan hanya boleh diubah/dihapus oleh pemiliknya.
- **FR-5.3:** Tersedia pengaturan mode (`personal` | `toko`) yang disimpan di **local storage** (`AsyncStorage` di native, `localStorage` di web).
- **FR-5.4:** Saat sesi dipulihkan atau pengguna **login kembali** dan mode tersimpan adalah `toko` (dengan `hasStore === true`), aplikasi otomatis menavigasi ke halaman **Toko** (`/toko`) alih-alih ke Katalog Personal; jika `hasStore === false`, mode otomatis di-reset ke `personal`.

---

## 6. Kebutuhan Non-Fungsional & UI/UX

- **Navigasi Bawah:**
  - `Katalog` (Belanja) · `Pesanan` (Belanja & Penjualan) · `Toko` (Dashboard Toko / CTA Buka Toko) · `Profil` (Akun, Buku Alamat, Wishlist, Tema).
- **Responsif Tablet:**
  - Katalog 3–4 kolom; Checkout, Detail Pesanan, Profil, Buka Toko, dan Dashboard Toko menggunakan layout 2 kolom adaptif (`useResponsive`).
- **Tema:** Mendukung mode terang dan mode gelap (`dark:`).
- **Keamanan:** JWT Supabase diverifikasi di backend Go; validasi stok, harga, ongkir, dan kepemilikan dilakukan di server.

---

## 7. Ringkasan Endpoint Terkait Konsep Multi-Toko

| Endpoint | Fungsi |
|---|---|
| `GET /api/v1/tanaman?penjual_id=...` | Katalog publik (opsional filter per toko) |
| `POST /api/v1/toko/buka` | Aktivasi toko baru untuk user personal |
| `GET /api/v1/toko/saya` | Profil toko milik user login |
| `GET /api/v1/toko/{pemilikId}` | Profil toko publik untuk halaman Etalase Toko |
| `POST /api/v1/pesanan` | Checkout per toko + validasi anti self-order |
| `GET /api/v1/pesanan?scope=pembeli\|toko` | Daftar belanjaan pribadi vs pesanan masuk toko |

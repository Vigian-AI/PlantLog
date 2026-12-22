# Pembagian Jobdesk Fitur PlantLog (3 Orang)

Dokumen ini membagi seluruh fitur aplikasi **PlantLog** (Frontend Expo/React Native & Backend Go + Supabase) menjadi 3 bagian yang seimbang berdasarkan alur utama masing-masing anggota tim.

---

## 1. Indah — Mulai dari Login (Autentikasi, Profil, Alamat & Komunikasi)

Fokus pada alur masuk pengguna, manajemen akun, alamat pengiriman, serta komunikasi & notifikasi antar pengguna.

### Fitur & Tanggung Jawab
- **Autentikasi & Sesi Pengguna (`auth`)**
  - Halaman Login (Email & Google OAuth) — `frontend/src/modules/auth/screens/LoginScreen.tsx`
  - Halaman Daftar Akun Baru — `frontend/src/modules/auth/screens/RegisterScreen.tsx`
  - Lupa Kata Sandi & Reset Kata Sandi (OTP / Recovery Link) — `ForgotPasswordScreen.tsx`, `ResetPasswordScreen.tsx`
  - State Autentikasi & Mode Aplikasi (`personal` / `toko`) — `AuthProvider.tsx`
  - Backend Verifikasi JWT/JWKS & Endpoint `/api/v1/me` — `backend/internal/modules/auth/`
- **Profil & Buku Alamat (`auth` & `alamat`)**
  - Halaman Profil Pengguna, Ubah Nama/No HP, & Upload Foto Profil (`foto_profil`) — `ProfileScreen.tsx`
  - Daftar & Form Alamat Pembeli + Pin Lokasi Peta — `AlamatListScreen.tsx`, `AlamatFormScreen.tsx`
  - Alamat Asal Pengiriman Toko — `StoreAddressScreen.tsx`
  - Backend CRUD Alamat (`/api/v1/alamat`) — `backend/internal/modules/alamat/`
- **Operasional, Pengaturan & Identitas Toko (`toko`)**
  - Aktivasi Buka Toko, Dashboard Toko, & Identitas + Upload Foto Profil Toko (`foto_toko`) — `BukaTokoScreen.tsx`, `TokoScreen.tsx`, `IdentitasTokoScreen.tsx`
  - Pengaturan Kurir/Packing & Opsi Ambil Sendiri — `PengirimanTokoScreen.tsx`, `PengambilanTokoScreen.tsx`
  - Laporan Penjualan Toko — `LaporanPenjualanScreen.tsx`

---

## 2. Vigian — Mulai dari Katalog (Katalog Tanaman, Media, Jurnal & Produk Toko)

Fokus pada eksplorasi tanaman, pengelolaan media/foto, catatan perawatan kebun, dan manajemen katalog produk penjual.

### Fitur & Tanggung Jawab
- **Katalog Tanaman (`tanaman`)**
  - Halaman Utama Katalog, Pencarian Tanaman/Toko, & Filter Kategori — `CatalogScreen.tsx`
  - Halaman Detail Tanaman, Galeri Foto, Wishlist, & Ulasan — `PlantDetailScreen.tsx`
  - Halaman Tambah Produk Tanaman Baru — `AddPlantScreen.tsx`
  - Backend Katalog & Pencarian (`/api/v1/tanaman`) — `backend/internal/modules/tanaman/`
- **Media & Upload Gambar (`media`)**
  - Picker Kamera/Galeri, Kompresi Gambar, & Upload ke Supabase Storage (`foto-tanaman`, `foto-jurnal`) — `MediaUploadScreen.tsx`, `ImagePickerField.tsx`, `frontend/src/modules/media/`
  - Backend Upload Media (`/api/v1/media/upload`) — `backend/internal/modules/media/`
- **Jurnal Kebun (`jurnal`)**
  - Daftar Tanaman untuk Jurnal & Detail Catatan Perkembangan Harian — `JurnalScreen.tsx`, `JurnalDetailScreen.tsx`
  - Backend Jurnal Kebun (`/api/v1/jurnal`) — `backend/internal/modules/jurnal/`
- **Etalase & Manajemen Produk Toko (`toko`)**
  - Etalase Publik Toko — `EtalaseTokoScreen.tsx`
  - Manajemen Stok Pot, Harga, & Edit Produk Toko — `ManajemenProdukScreen.tsx`

---

## 3. Wahyu — Mulai dari Pembayaran (Keranjang, Checkout, Pembayaran, Pengiriman & Dompet Toko)

Fokus pada seluruh alur transaksi marketplace, pembayaran platform, pelacakan pengiriman, serta pengelolaan operasional & keuangan toko.

### Fitur & Tanggung Jawab
- **Keranjang & Checkout (`pesanan`)**
  - Keranjang Belanja Multi-Toko — `CartScreen.tsx`, `cartStore.ts`
  - Checkout, Estimasi Ongkir Kurir, Opsi Packing, & Perhitungan **Fee Platform 5%** — `CheckoutScreen.tsx`
  - Backend Checkout Atomik (`checkout_pesanan`), Ongkir, & Manajemen Pesanan — `backend/internal/modules/pesanan/`
- **Pembayaran (`pembayaran`)**
  - Halaman Tagihan & Pembayaran (Virtual Account & QRIS PlantLog, Mode Dummy/Simulasi & Siap Midtrans) — `PaymentScreen.tsx`, `QrisCodeCard.tsx`, `PaymentCountdown.tsx`
  - Efek Suara Transaksi Berhasil (`payment-success.wav`, `payout-success.wav`) — `frontend/src/shared/lib/sounds.ts`
  - Backend Pembayaran, Simulasi Bayar, & Webhook (`/api/v1/pembayaran`, `/api/v1/webhook/pembayaran`) — `backend/internal/modules/pembayaran/`
- **Pesanan & Pelacakan Pengiriman (`pesanan`)**
  - Daftar Pesanan Pembeli & Penjual — `OrderListScreen.tsx`
  - Detail Pesanan, Cetak Label Pengiriman, Input Resi, Klaim Garansi, & Peta Pantau Pengiriman (aktif saat status `dikirim`) — `OrderDetailScreen.tsx`, `OrderTrackingMap.tsx`, `ShippingLabelModal.tsx`
- **Dompet Penjualan Toko (`toko`)**
  - Dompet Penjualan (Saldo Bersih Setelah Fee 5%, Pilihan Bank/E-Wallet Penarikan, Validasi Minimum Rp 10.000, Modal Konfirmasi) — `DompetPenjualanScreen.tsx`, `backend/internal/modules/toko/`
- **Chat & Notifikasi (`chat` & `notifications`)**
  - Daftar Percakapan & Ruang Chat Pembeli–Penjual — `ChatListScreen.tsx`, `ChatRoomScreen.tsx`
  - Notifikasi In-App & Push/Local Notification — `frontend/src/modules/notifications/`, `backend/internal/modules/notifikasi/`

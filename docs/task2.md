# Analisis System Analyst & QA — Roadmap Flow Marketplace PlantLog (ala Shopee)

Dokumen ini berisi hasil audit QA, analisis kesenjangan (gap) alur marketplace dibanding standar **Shopee**, serta daftar kebutuhan dan backlog perbaikan yang perlu dikerjakan.

---

## 1. Temuan Bug & Inkonsistensi Kode (QA Audit)

| Prioritas | Area | Temuan Saat Ini | Lokasi Kode | Status |
|---|---|---|---|---|
| **High** | Checkout Multi-Toko | Jika keranjang berisi produk dari >1 toko, `handleCheckout` membuat beberapa pesanan lalu langsung me-redirect ke `/pesanan` tanpa ringkasan tagihan/pembayaran gabungan. | `frontend/src/modules/pesanan/screens/CheckoutScreen.tsx` | Fixed |
| **High** | Ongkos Kirim Statis | Tarif kurir di checkout masih statis (`JNE Rp22.000`, `SiCepat Rp28.000`, `J&T Rp20.000`), belum dihitung berdasarkan jarak koordinat (`latitude`/`longitude`) toko ke pembeli maupun `berat_gram` produk. | `frontend/src/modules/pesanan/screens/CheckoutScreen.tsx` | Fixed |
| **Medium** | Dark Mode Belum Merata | 5 layar utama belum memiliki varian kelas `dark:`: `OrderListScreen`, `PaymentScreen`, `AddPlantScreen`, `PlantDetailScreen`, dan `JurnalScreen`. | `frontend/src/modules/*/screens/` | Fixed |
| **Medium** | Pemisahan Detail Produk | `PlantDetailScreen` masih memuat kontrol manajemen foto untuk pemilik; seharusnya fokus sebagai halaman pembeli dan edit produk dipusatkan di `ManajemenProdukScreen`. | `frontend/src/modules/tanaman/screens/PlantDetailScreen.tsx` | Fixed |
| **Low** | Automated Test Frontend | `frontend/package.json` belum memiliki runner unit/integration test (`jest` / `@testing-library/react-native`); validasi baru sebatas `typecheck` dan `expo lint`. | `frontend/package.json` | Open |

---

## 2. Analisis Gap Alur Marketplace (ala Shopee)

### A. Alur Pembeli (Buyer Journey)
1. **Jelajah & Filter Katalog**
   - [ ] Tambah filter rentang harga (min/max), stok tersedia, lokasi kota toko, serta urutan (terbaru, terlaris, harga terendah/tertinggi) di backend `GET /api/v1/tanaman` & `CatalogScreen.tsx`.
2. **Keranjang & Wishlist Persisten**
   - [ ] Sinkronisasi keranjang (`GET/POST/PUT/DELETE /api/v1/keranjang`) dan wishlist (`GET/POST/DELETE /api/v1/wishlist`) ke database agar konsisten lintas perangkat.
3. **Checkout ala Shopee**
   - [x] Tambah **pemilih alamat** langsung dari Buku Alamat (`AlamatList`) di `CheckoutScreen.tsx` (tidak hanya prefill 1 alamat pertama).
   - [x] Hitung dan pilih kurir + estimasi ongkir **per toko** berdasarkan titik asal toko (`is_toko = true`) dan tujuan pembeli.
   - [x] Dukungan ringkasan pembayaran multi-toko (batch payment / daftar tagihan per pesanan) setelah checkout.
4. **Pembayaran Otomatis**
   - [ ] Integrasi penuh webhook gateway pembayaran (Midtrans / QRIS dinamis) agar status otomatis berubah menjadi `dibayar` tanpa tombol verifikasi manual.
5. **Pantau Pesanan & Ulasan**
   - [ ] Integrasi API tracking kurir (Biteship / RajaOngkir) untuk status perjalanan kurir real-time pada `OrderTrackingMap` dan `GET /api/v1/pesanan/{id}/lacak`.
   - [ ] Tambah fitur **Ulasan & Rating** produk/toko (bintang, komentar, foto) setelah pesanan berstatus `selesai`.

### B. Alur Penjual (Seller Journey)
1. **Otomasi Resi & Pengiriman**
   - [ ] Terbitkan nomor resi otomatis di backend saat pesanan dibayar/diproses (atau terhubung ke booking kurir), dan siapkan template label cetak standar thermal/A6.
2. **Komunikasi & Notifikasi**
   - [x] Tambah modul **Chat Pembeli ↔ Penjual** (menghubungkan tombol chat di `PlantDetailScreen.tsx` dan detail pesanan).
   - [ ] Tambah **Push Notification & Supabase Realtime** agar pembeli langsung mendapat notifikasi saat penjual mengonfirmasi, mengemas, atau menyerahkan paket ke kurir.

---

## 3. Prioritas Pengerjaan yang Disarankan

### Fase 1 — Perbaikan Konsistensi & Fondasi Checkout
- [x] Ratakan dukungan `dark:` mode pada `OrderListScreen`, `PaymentScreen`, `AddPlantScreen`, `PlantDetailScreen`, dan `JurnalScreen`.
- [x] Tambah pemilih alamat dari Buku Alamat di `CheckoutScreen.tsx`.
- [x] Tambah endpoint & perhitungan estimasi ongkir dinamis (`POST /api/v1/ongkir/estimasi`) berbasis koordinat/jarak & `berat_gram` per toko.

### Fase 2 — Otomasi Transaksi & Tracking Real-time
- [ ] Auto-generate resi di backend pada alur pembayaran/proses pesanan + integrasi adaptor kurir (Biteship/RajaOngkir).
- [ ] Tambah Supabase Realtime / push notification untuk pembaruan status pesanan pembeli.
- [x] Perbaiki alur pembayaran multi-toko setelah checkout.

### Fase 3 — Retensi & Pengalaman Marketplace Lengkap
- [ ] Persistensi `keranjang` & `wishlist` ke backend + notifikasi restock.
- [ ] Modul **Ulasan & Rating** produk setelah pesanan `selesai`.
- [x] Modul **Chat Pembeli ↔ Penjual**.
- [ ] Setup automated unit/UI test frontend (`jest` + `@testing-library/react-native`).

---

## 4. Audit Fitur yang Masih Hardcode / Mock / Belum Berfungsi

Hasil inspeksi kode menemukan beberapa fitur yang datanya masih statis (*hardcode*), hanya tersimpan di *state* lokal, atau belum terhubung antar-modul:

| Area | Kondisi Saat Ini | Lokasi Kode | Dampak ke Pengguna |
|---|---|---|---|
| **Notifikasi** | Menggunakan array statis `sampleNotifications` (3 item contoh: *Monstera Thai Constellation*, *Philodendron Pink Princess*). Tidak ada tabel/API notifikasi dan belum ada status *unread* / badge. | `frontend/src/modules/notifications/NotificationsScreen.tsx` | **Fixed** — diganti `notificationService.ts` berbasis pesanan pembeli/toko, stok katalog, & status *unread* persisten (`AsyncStorage`). |
| **Penarikan Saldo (Dompet)** | `payouts` hanya disimpan di `useState` lokal (`DompetPenjualanScreen`), dan `withdrawTarget` hardcode `'Rekening Toko (BCA)'` tanpa membaca `rekening_bank` profil toko. | `frontend/src/modules/toko/screens/DompetPenjualanScreen.tsx` | Riwayat penarikan dan pengurangan saldo hilang saat halaman ditutup atau di-refresh. |
| **Pengaturan Pengiriman ↔ Checkout** | `PengirimanTokoScreen` masih memanggil `getStoreProfile` (`/toko` umum, bukan `/toko/saya`), dan `CheckoutScreen` belum membaca `kurir_aktif`/`packing_aktif` milik toko yang dibeli. | `frontend/src/modules/toko/screens/PengirimanTokoScreen.tsx`, `frontend/src/modules/pesanan/screens/CheckoutScreen.tsx` | Pengaturan kurir/packing yang disimpan penjual tidak berpengaruh di halaman checkout pembeli. |
| **Wishlist Katalog** | `favorites` disimpan di `useState<string[]>([])` pada `CatalogScreen` tanpa `AsyncStorage` maupun API backend. | `frontend/src/modules/tanaman/screens/CatalogScreen.tsx` | Daftar wishlist hilang setiap kali aplikasi ditutup/reload. |
| **Tombol Chat di Detail Produk** | Ikon/tombol `chat` sudah tampil di action bar `PlantDetailScreen`, namun belum terhubung ke modul/layar percakapan. | `frontend/src/modules/tanaman/screens/PlantDetailScreen.tsx` | **Fixed** — terhubung ke `chatService.ts`, `ChatListScreen`, dan `ChatRoomScreen`. |
| **Manajemen Klaim Garansi (Penjual)** | Pembeli sudah bisa mengirim `submitWarrantyClaim`, tetapi belum ada halaman/tab khusus di Dashboard Toko untuk penjual meninjau dan memproses klaim masuk. | `frontend/src/modules/pesanan/screens/OrderDetailScreen.tsx`, `frontend/src/modules/toko/screens/TokoScreen.tsx` | Penjual kesulitan memantau dan merespons klaim tanaman rusak. |


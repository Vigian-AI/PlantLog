# Catatan Perkembangan Error & Perbaikan — PlantLog

Dokumen ini mencatat daftar error, bug, dan temuan UI/UX yang dilaporkan beserta status penanganannya.

---

## Ringkasan Status

| ID | Tanggal | Area | Ringkasan Masalah | Status |
|---|---|---|---|---|
| ERR-001 | 2026-12-16 | Profile / Koneksi | Pesan `"Tidak dapat terhubung ke server PlantLog. Periksa koneksi internet Anda"` muncul di halaman Profile | Fixed |
| ERR-002 | 2026-12-16 | Toko / Profile | Sudah buka toko, tetapi saat klik **Buka Toko** malah diarahkan untuk mendaftar lagi | Fixed |
| ERR-003 | 2026-12-16 | Toko / Akun | Nomor HP toko seharusnya otomatis sama dengan nomor HP akun pribadi | Fixed |
| ERR-004 | 2026-12-16 | Login UI | Tombol pengubah tema tidak diperlukan di halaman Login | Fixed |
| ERR-005 | 2026-12-16 | Toko UI (Dark Mode) | Dark theme di halaman/menu Toko masih belum konsisten | Fixed |
| ERR-006 | 2026-12-16 | Toko Navigasi | Saat membuka halaman/menu di Toko masih ada efek swipe, seharusnya transisi normal biasa | Fixed |
| ERR-007 | 2026-12-16 | Etalase Toko | Produk toko orang lain tidak tampil saat mengunjungi etalase toko | Fixed |
| ERR-008 | 2026-12-16 | Jurnal / Perkembangan | Error saat mencatat perkembangan (`render-component.js` line 135, `api.js` line 27) | Fixed |
| FEAT-001 | 2026-12-16 | Alamat & Ongkir | Tambah lokasi alamat (koordinat/ongkir) baik untuk toko maupun pembeli | Done |
| FEAT-002 | 2026-12-16 | Detail Produk | Fitur melihat riwayat perawatan/perkembangan tanaman langsung di detail produk | Done |

---

## Detail & Log Perkembangan

### ERR-001 — Koneksi Server pada Halaman Profile
- **Tanggal Lapor:** 2026-12-16
- **Status:** Fixed
- **Gejala:** Muncul pesan `"Tidak dapat terhubung ke server PlantLog. Periksa koneksi internet Anda"` pada halaman Profile.
- **Akar Masalah:** `AuthProvider` langsung menampilkan `profileError` dan membiarkan `profile = null` ketika `fetchMe()` gagal karena server Go tidak terjangkau.
- **Perbaikan:**
  - `2026-12-16`: Ditambahkan fallback ke tabel `profiles` & `toko_profil` Supabase serta cache lokal (`AsyncStorage`) di `frontend/src/modules/auth/hooks/AuthProvider.tsx` saat terjadi network error (`isApiNetworkError`), serta ekspor `isApiNetworkError` di `frontend/src/core/api/index.ts`.

### ERR-002 — Status Toko Tidak Terbaca saat Klik Buka Toko
- **Tanggal Lapor:** 2026-12-16
- **Status:** Fixed
- **Gejala:** Pengguna sudah membuka toko, tetapi ketika menekan tombol/menu **Buka Toko**, alur tetap mengarahkan ke pendaftaran toko ulang.
- **Akar Masalah:** `hasStore` hanya bergantung pada `profile?.peran === 'penjual'` (yang ikut gagal saat `fetchMe()` error), `TokoScreen` memanggil `/toko` alih-alih `/toko/saya`, dan `BukaTokoScreen` tidak memeriksa `hasStore`.
- **Perbaikan:**
  - `2026-12-16`: Ditambahkan `getMyStoreProfile` (`/toko/saya` + fallback Supabase `toko_profil`) di `frontend/src/modules/toko/services/storeService.ts`, pengecekan otomatis kepemilikan toko di `AuthProvider.tsx`, penggunaan `getMyStoreProfile` di `TokoScreen.tsx`, dan guard redirect ke `/toko` di `BukaTokoScreen.tsx` jika `hasStore === true`.

### ERR-003 — Sinkronisasi Nomor HP Toko dengan Akun Pribadi
- **Tanggal Lapor:** 2026-12-16
- **Status:** Fixed
- **Gejala:** Nomor HP toko tidak otomatis mengikuti/sama dengan nomor HP akun pribadi pengguna.
- **Akar Masalah:** `BukaTokoScreen` dan `IdentitasTokoScreen` menyimpan `no_hp` terpisah (bahkan `IdentitasTokoScreen` menggunakan nilai default statis) tanpa sinkronisasi dengan `profile.no_hp`.
- **Perbaikan:**
  - `2026-12-16`: Nomor HP pada `BukaTokoScreen.tsx` dan `IdentitasTokoScreen.tsx` kini otomatis mengikuti `profile.no_hp` akun pribadi (dan menyinkronkan balik ke `updateProfile` bila sebelumnya kosong), serta `ProfileScreen.tsx` ikut menyinkronkan perubahan nomor HP ke profil toko jika toko sudah aktif.

### ERR-004 — Hapus Tombol Tema di Halaman Login
- **Tanggal Lapor:** 2026-12-16
- **Status:** Fixed
- **Gejala:** Terdapat tombol pengubah tema di halaman Login yang seharusnya tidak diperlukan.
- **Perbaikan:**
  - `2026-12-16`: Tombol pengubah tema dihapus dari header `AuthShell.tsx`.

### ERR-005 — Inkonsistensi Dark Theme di Toko
- **Tanggal Lapor:** 2026-12-16
- **Status:** Fixed
- **Gejala:** Tampilan dark theme di halaman/menu Toko masih belum konsisten antar komponen/layar.
- **Akar Masalah:** Sejumlah layar di modul `toko` belum memiliki varian kelas `dark:` untuk background, border, dan teks.
- **Perbaikan:**
  - `2026-12-16`: Kelas `dark:` (`dark:bg-canvas-dark`, `dark:bg-paper-dark`, `dark:text-ink-dark`, `dark:border-line-dark`, `dark:border-border-dark`, `dark:text-muted-dark`, `dark:text-rust-dark`, `dark:text-leaf-dark`) dilengkapi pada `TokoScreen.tsx`, `IdentitasTokoScreen.tsx`, `KanalPembayaranScreen.tsx`, `PengambilanTokoScreen.tsx`, `DompetPenjualanScreen.tsx`, `LaporanPenjualanScreen.tsx`, dan `ManajemenProdukScreen.tsx`.

### ERR-006 — Efek Swipe Navigasi di Toko
- **Tanggal Lapor:** 2026-12-16
- **Status:** Fixed
- **Gejala:** Saat membuka halaman atau menu di dalam fitur Toko masih menggunakan efek swipe; seharusnya menggunakan transisi standar biasa.
- **Akar Masalah:** Rute `toko/*` dan `jurnal/*` pada root `Stack` menggunakan animasi default horizontal slide/swipe beserta gesture swipe-back.
- **Perbaikan:**
  - `2026-12-16`: Ditambahkan konfigurasi `options={{ animation: 'fade', gestureEnabled: false }}` untuk seluruh rute `toko/*`, `jurnal/*`, dan `profile/toko` di `frontend/src/app/_layout.tsx`.

### ERR-007 — Produk Tidak Tampil di Etalase Toko Orang Lain
- **Tanggal Lapor:** 2026-12-16
- **Status:** Fixed
- **Gejala:** Saat mengunjungi toko orang lain, produk yang sudah di-listing tidak tampil.
- **Perbaikan:**
  - `2026-12-16`: `EtalaseTokoScreen.tsx` diperbaiki agar menangani `plantlog-official`, serta menambahkan fallback ke Supabase `tanaman` dan pencocokan `localCatalog` (berdasarkan `penjual_id` maupun `nama_toko`) saat backend tidak terjangkau.

### ERR-008 — Error saat Mencatat Perkembangan Tanaman
- **Tanggal Lapor:** 2026-12-16
- **Status:** Fixed
- **Gejala:** Error `render-component.js line 135, api.js line 27` muncul saat mencatat perkembangan tanaman di Jurnal.
- **Perbaikan:**
  - `2026-12-16`: `JurnalDetailScreen.tsx` diberi `key` unik pada container form/tombol mobile, menghapus `shadow-lg` & `bg-canvas/95` yang memicu `CssInterop upgrade warning` di `react-native-css-interop`, serta meneruskan `session?.access_token` ke seluruh operasi jurnal.

### FEAT-001 — Lokasi Alamat untuk Hitung Ongkir (Toko & Pembeli)
- **Tanggal Lapor:** 2026-12-16
- **Status:** Done
- **Perbaikan:**
  - `2026-12-16`: Menambahkan bagian **Titik Lokasi Ongkir** (`kode_pos`, `area_id`, `latitude`, `longitude`, dan tombol **Gunakan GPS** untuk web) di `AlamatForm.tsx`, serta input `kota`, `provinsi`, dan `kode_pos` di `BukaTokoScreen.tsx` yang otomatis menyimpan alamat asal pengiriman toko (`is_toko: true`).

### FEAT-002 — Riwayat Tanaman di Detail Produk
- **Tanggal Lapor:** 2026-12-16
- **Status:** Done
- **Perbaikan:**
  - `2026-12-16`: Menambahkan kartu **Riwayat Tanaman** langsung di `PlantDetailScreen.tsx` yang memuat catatan perawatan/perkembangan dari `listJournalEntries({ tanamanId })` beserta tanggal, lencana aktivitas, catatan, dan foto.

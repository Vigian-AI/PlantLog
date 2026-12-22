# Dokumentasi Lengkap Jobdesk Indah — PlantLog

Dokumen ini adalah penjelasan lengkap khusus bagian **Indah** sesuai pembagian di [`jobdesk.md`](jobdesk.md):
**Mulai dari Login — Autentikasi, Profil, Buku Alamat, & Operasional/Pengaturan Toko**.

Disusun dengan bahasa yang mudah dipahami agar kamu benar-benar mengerti alur fitur, peran tiap file, cara kerja Frontend–Backend–Supabase, sampai poin penting untuk presentasi.

---

## Ringkasan Besar: Apa yang Kamu Kerjakan?

Secara sederhana, tanggung jawabmu mencakup **3 pilar besar** yang menjadi fondasi seluruh aplikasi PlantLog:

1. **Pilar 1 — Autentikasi & Sesi (`auth`)**
   Mengatur cara pengguna **masuk, mendaftar, lupa/reset kata sandi, menjaga sesi login tetap aman dengan JWT**, serta menyimpan **Mode Aplikasi (`personal` vs `toko`)** agar persisten saat aplikasi dibuka lagi.
2. **Pilar 2 — Profil & Buku Alamat (`auth` & `alamat`)**
   Mengatur **identitas akun pengguna** (nama, no HP, foto profil, tema gelap/terang) dan **buku alamat** (alamat pengiriman pembeli dengan pin peta OpenStreetMap + alamat asal pengiriman toko).
3. **Pilar 3 — Operasional, Pengaturan & Identitas Toko (`toko`)**
   Mengatur proses **Buka Toko** (mengubah akun personal menjadi penjual tanpa logout), **Dashboard Toko**, **Identitas & Foto Toko**, **Pengaturan Kurir & Packing**, **Pengaturan Ambil Sendiri**, serta **Laporan Penjualan Toko**.

```mermaid
flowchart TD
    A["1. Login / Register / Google OAuth\n(Supabase Auth → JWT)"] --> B["AuthProvider\nSimpan sesi, profil, status toko,\n& Mode Personal / Toko"]
    B --> C["2. Profil & Foto Profil\n(GET/PUT /api/v1/me)"]
    B --> D["3. Buku Alamat + Pin Peta OSM\n(CRUD /api/v1/alamat)"]
    B --> E["4. Buka Toko\n(POST /api/v1/toko/buka)"]
    E --> F["5. Dashboard Toko (/toko)\nMode Toko Persisten"]
    F --> G["Identitas & Foto Toko\n(PUT /api/v1/toko)"]
    F --> H["Alamat Asal Toko\n(is_toko = true)"]
    F --> I["Pengiriman (Kurir & Packing)\n& Pengambilan Sendiri"]
    F --> J["Laporan Penjualan Toko\n(Omzet, Periode, Terlaris)"]
```

---

## PILAR 1: Autentikasi & Sesi Pengguna (`auth`)

### 1.1 Halaman Login — Email & Google OAuth
- **File Frontend:**
  - `frontend/src/modules/auth/screens/LoginScreen.tsx`
  - `frontend/src/modules/auth/components/GoogleAuthButton.tsx`
  - `frontend/src/modules/auth/components/AuthShell.tsx`
  - `frontend/src/modules/auth/services/auth.ts`
- **Cara Kerja (Langkah demi Langkah):**
  1. **Login Email & Password:**
     - User mengisi email dan kata sandi → frontend cek dulu apakah keduanya tidak kosong.
     - Memanggil `signIn(email, password)` dari `useAuth()` → meneruskan ke `supabase.auth.signInWithPassword(...)`.
     - Jika salah, pesan error dari Supabase diterjemahkan ke bahasa Indonesia yang ramah melalui `translateAuthError(...)`.
     - Jika benar, Supabase menerbitkan **Session** berisi **JWT Access Token** dan **Refresh Token**.
  2. **Login dengan Google (OAuth 2.0):**
     - User klik tombol **"Masuk dengan Google"** → memanggil `signInWithGoogleOAuth()`.
     - **Di Web:** redirect langsung ke halaman login Google lalu kembali ke `window.location.origin`.
     - **Di Mobile (Android/iOS):** membuka browser OAuth lalu kembali ke aplikasi lewat deep link `plantlog://` (`ExpoLinking.createURL('')`).
     - Fungsi `completeOAuthFromUrl()` menukar parameter `?code=...` (PKCE) atau `#access_token=...` menjadi sesi aktif Supabase.

### 1.2 Halaman Daftar Akun Baru (Register)
- **File Frontend:** `frontend/src/modules/auth/screens/RegisterScreen.tsx`
- **Validasi di Frontend:**
  - Nama lengkap minimal **2 karakter**.
  - Format email harus valid (mengandung `@`).
  - Kata sandi minimal **6 karakter**.
  - Konfirmasi kata sandi harus sama persis dengan kata sandi.
- **Yang Terjadi di Database:**
  - Frontend memanggil `supabase.auth.signUp({ email, password, options: { data: { nama } } })`.
  - Di Supabase PostgreSQL, terdapat trigger otomatis **`handle_new_user()`** (migrasi `001` & `011`) yang langsung membuat baris baru di tabel `public.profiles` dengan nama dari form / akun Google dan peran awal **`pembeli`**.
  - Jika konfirmasi email aktif, layar menampilkan pesan sukses + tombol menuju halaman Login.

### 1.3 Lupa Kata Sandi & Reset Kata Sandi
- **File Frontend:**
  - `frontend/src/modules/auth/screens/ForgotPasswordScreen.tsx`
  - `frontend/src/modules/auth/screens/ResetPasswordScreen.tsx`
- **Alur Pintar yang Sudah Dibangun:**
  1. Di `ForgotPasswordScreen`:
     - Memvalidasi format email dengan Regex sebelum mengirim permintaan reset.
     - Setelah email pemulihan terkirim, tombol kirim ulang diberi **cooldown 60 detik** (`RESEND_COOLDOWN_SEC = 60`) agar tidak bisa di-spam.
     - Menyediakan 2 jalur pemulihan: klik tautan dari email **atau** masukkan **kode OTP** langsung di layar.
  2. Di `ResetPasswordScreen`:
     - Saat halaman dibuka, otomatis memeriksa sesi pemulihan lewat **4 metode fallback** agar bekerja lancar di Web maupun Mobile:
       1. Cek sesi yang sudah aktif (dari verifikasi OTP).
       2. Tukar kode **PKCE** (`?code=...`) dengan `exchangeCodeForSession`.
       3. Verifikasi **`token_hash`** (`?token_hash=...&type=recovery`) dengan `verifyOtp`.
       4. Baca token dari **URL hash** (`#access_token=...&refresh_token=...`) dengan `setSession`.
     - Setelah sesi pemulihan valid, user mengetik kata sandi baru + konfirmasi → `updatePassword()`.

### 1.4 State Autentikasi Global & Mode Persisten (`personal` / `toko`)
- **File Frontend:**
  - `frontend/src/modules/auth/hooks/AuthProvider.tsx`
  - `frontend/src/modules/auth/components/AuthGuard.tsx`
- **Peran `AuthProvider.tsx` (Otak dari Sesi Aplikasi):**
  - Membungkus seluruh aplikasi menggunakan **React Context** (`useAuth()`), menyediakan: `session`, `user`, `profile`, `isAuthenticated`, `hasStore`, `isSeller`, dan `appMode`.
  - **Menghubungkan Token ke Backend:** otomatis memasang `setAuthTokenProvider` sehingga setiap kali modul lain memanggil Backend Go, header `Authorization: Bearer <JWT>` otomatis dikirim.
  - **Isolasi Keranjang per User:** memanggil `setCartUserScope(userId)` agar isi keranjang tidak tercampur antar akun saat berganti login.
  - **Mode Aplikasi Persisten (ala DANA Bisnis):**
    - Pilihan mode (`personal` atau `toko`) disimpan di penyimpanan lokal perangkat dengan key `plantlog_app_mode` (`AsyncStorage` di HP / `localStorage` di Web).
    - Jika user punya toko (`hasStore === true`) dan terakhir memakai mode `toko`, maka saat membuka aplikasi lagi / login kembali, aplikasi **langsung mengarahkan ke Dashboard Toko (`/toko`)**.
    - Jika user belum punya toko, mode otomatis dikembalikan ke `personal`.
  - **Ketahanan Jaringan (*Fallback Profile*):** menyimpan cache profil lokal (`plantlog_profile_<userId>`) dan fallback baca langsung dari Supabase jika backend sementara tidak terjangkau.
  - **`AuthGuard.tsx`:** komponen pelindung halaman privat — jika tamu (belum login) membuka halaman profil/alamat/buka toko, tampilkan ajakan login.

### 1.5 Backend Verifikasi JWT/JWKS & Endpoint `/api/v1/me`
- **File Backend:** `backend/internal/modules/auth/`
  - `middleware.go` — `SupabaseTokenVerifier` & `Guard`
  - `handler.go` — `GetMe` & `UpdateMe`
  - `service.go` — validasi logika bisnis profil
  - `repository.go` — query ke PostgreSQL (`pgxpool`) atau Supabase REST fallback
  - `model.go` — struct `Profile`, `UpdateProfileInput`, `Identity`
  - `module.go` — registrasi route `/api/v1/me` dengan **Auth Rate Limiter** (5 RPS, burst 10)
- **Bagaimana Keamanan Token Bekerja di Backend Go:**
  1. Middleware mengambil token dari header `Authorization: Bearer <token>`.
  2. `SupabaseTokenVerifier.Verify()` memvalidasi token dengan **`golang-jwt/jwt/v5`**:
     - Wajib punya masa berlaku (`exp`) dan belum kedaluwarsa.
     - Issuer (`iss`) harus cocok dengan `{SUPABASE_URL}/auth/v1`.
     - Audience (`aud`) harus `"authenticated"`.
     - Tanda tangan diverifikasi menggunakan **JWKS** (`/auth/v1/.well-known/jwks.json`) untuk kunci publik asimetris (`ES256`/`RS256`), dengan dukungan cache JWKS.
  3. Hasil verifikasi (`userID` dari claim `sub` + `email` + `role`) dimasukkan ke `context` Go — sehingga handler **tidak pernah percaya ID user dari body request**.
- **Endpoint & Proteksi Anti-Eskalasi Peran:**
  - `GET /api/v1/me`: mengambil profil milik user login dari tabel `profiles` (dengan fallback aman jika baris profil belum sempat sinkron).
  - `PUT /api/v1/me`: hanya menerima 3 field:
    - `nama`: wajib diisi, maks 100 karakter.
    - `no_hp`: opsional, jika diisi harus 6–25 karakter.
    - `foto_profil`: opsional, URL foto hasil upload.
  - **Keamanan Penting:** decoder JSON ketat menolak field asing! Jika seseorang mencoba mengakali API dengan mengirim `{"nama": "Indah", "peran": "penjual"}`, server langsung menolak dengan **HTTP 400 Bad Request**. Satu-satunya cara sah menjadi `penjual` adalah lewat alur **Buka Toko** (`POST /api/v1/toko/buka`).

---

## PILAR 2: Profil & Buku Alamat (`auth` & `alamat`)

### 2.1 Halaman Profil & Upload Foto Profil (`foto_profil`)
- **File Frontend:** `frontend/src/modules/auth/screens/ProfileScreen.tsx`
- **Fitur di Dalamnya:**
  - Menampilkan avatar/foto profil, nama, email, status peran (Personal / Penjual), dan jumlah alamat tersimpan.
  - **Pengaturan Tema 3 Mode:** `Sistem`, `Terang`, dan `Gelap` (`useThemeColors().setColorScheme`).
  - **Edit Nama & Nomor HP:** memanggil `updateProfile()` (`PUT /api/v1/me`). Pintarnya, jika akun sudah punya toko dan mengubah nomor HP di profil, nomor HP pada profil toko juga otomatis disinkronkan!
  - **Alur Upload Foto Profil (`foto_profil`):**
    1. Pilih foto dari galeri dengan crop persegi **1:1** (`pickImageFromGallery({ aspect: [1, 1], allowsEditing: true })`).
    2. Kompresi ukuran gambar di perangkat sebelum diunggah (`compressImage` → maks lebar **600px**, kualitas **80%**) supaya cepat dan hemat kuota.
    3. Upload ke backend `/api/v1/media/upload` masuk ke bucket **`foto-tanaman`** di Supabase Storage.
    4. URL foto hasil upload disimpan ke kolom `foto_profil` via `PUT /api/v1/me`.

### 2.2 Buku Alamat Pembeli + Pin Lokasi Peta Interaktif
- **File Frontend:**
  - `frontend/src/modules/auth/screens/AlamatListScreen.tsx` — daftar alamat (responsif 1 kolom di HP, 2 kolom di Tablet) + konfirmasi hapus.
  - `frontend/src/modules/auth/screens/AlamatFormScreen.tsx` — layar tambah / ubah alamat (mendukung mode tambah baru & mode edit via parameter `id`).
  - `frontend/src/modules/auth/components/AlamatForm.tsx` — formulir lengkap alamat + integrasi peta.
  - `frontend/src/modules/auth/hooks/useAlamat.ts` — custom hooks berbasis **TanStack React Query** (`useAlamatList`, `useStoreAlamat`, `useAlamatDetail`, `useCreateAlamat`, `useUpdateAlamat`, `useDeleteAlamat`) untuk caching & auto-refresh daftar alamat.
  - `frontend/src/modules/pesanan/components/OpenStreetMapPicker.tsx` — komponen peta interaktif **Leaflet.js 1.9.4 + OpenStreetMap**.
- **Kenapa Fitur Pin Peta Ini Penting?**
  - User cukup mengetuk/menggeser pin di peta (atau tekan tombol GPS) → sistem mengambil koordinat **`latitude` & `longitude`** serta otomatis mengisi kecamatan, kabupaten, provinsi, dan kode pos lewat *reverse geocoding* **Nominatim**.
  - Koordinat yang tersimpan di buku alamat ini nantinya dipakai saat **Checkout** untuk menghitung jarak estimasi ongkir dan syarat jarak fitur **Ambil Sendiri**.

### 2.3 Alamat Asal Pengiriman Toko
- **File Frontend:** `frontend/src/modules/auth/screens/StoreAddressScreen.tsx`
- **Fungsi:**
  - Layar khusus penjual untuk mengatur titik lokasi kebun/gudang sebagai **alamat asal pengiriman** dengan flag **`is_toko: true`**.
  - Memakai ulang komponen `AlamatForm` (dengan prop `isStoreMode`), termasuk fitur Pin Peta OpenStreetMap, sehingga ongkir dihitung dari titik kebun penjual ke alamat pembeli.

### 2.4 Backend CRUD Alamat (`/api/v1/alamat`)
- **File Backend:** `backend/internal/modules/alamat/` (`module.go`, `handler.go`, `service.go`, `repository.go`, `model.go`)
- **5 Endpoint Terproteksi Middleware JWT:**
  - `GET /api/v1/alamat` — ambil daftar alamat milik user login (bisa difilter `?is_toko=true`).
  - `GET /api/v1/alamat/{id}` — ambil detail 1 alamat (hanya jika milik user tersebut).
  - `POST /api/v1/alamat` — tambah alamat baru.
  - `PUT /api/v1/alamat/{id}` — ubah alamat milik sendiri.
  - `DELETE /api/v1/alamat/{id}` — hapus alamat milik sendiri.
- **Validasi & Keamanan di `service.go`:**
  - **Isolasi Kepemilikan:** seluruh query selalu mencocokkan `user_id` dari JWT, sehingga User A **mustahil** mengintip, mengubah, atau menghapus alamat User B.
  - **Proteksi Alamat Toko:** jika request mengirim `is_toko: true`, backend cek apakah `identity.Role == "penjual"`. Jika bukan penjual, langsung ditolak dengan `ErrForbidden` (HTTP 403).
  - **Validasi Field:**
    - `label` wajib diisi, maks 50 karakter (misal: Rumah, Kantor, Kebun).
    - `penerima` wajib diisi, maks 100 karakter.
    - `no_hp` 6–25 karakter.
    - `alamat_lengkap` 5–500 karakter.
    - Validasi UUID pada parameter `{id}`.

---

## PILAR 3: Operasional, Pengaturan & Identitas Toko (`toko`)

### 3.1 Aktivasi "Buka Toko"
- **File Frontend:** `frontend/src/modules/toko/screens/BukaTokoScreen.tsx`
- **File Backend:** `backend/internal/modules/toko/service.go` (`OpenStore`) & `handler.go` (`POST /api/v1/toko/buka`)
- **Alur 4 Langkah Otomatis Saat Klik "Buka Toko":**
  1. Validasi seluruh kolom wajib di form: **Nama Toko** (otomatis terisi saran `"Kebun <Nama User>"`), **Alamat Lengkap**, **Kota/Kabupaten**, **Provinsi**, **Kode Pos**, **Nomor HP/WA**, dan **Jam Buka** (default `08:00 - 17:00 WIB`).
  2. Memanggil `POST /api/v1/toko/buka`:
     - Di backend Go (`OpenStore`), profil toko disimpan ke tabel `toko_profil` dengan pengaturan default awal: kurir (`jne`, `sicepat`, `jnt`), packing (`standar`, `kardus`, `kayu`), estimasi proses (`1-2 hari kerja`), dan ambil sendiri aktif.
     - Backend secara resmi memanggil `PromoteUserToSeller` untuk mengubah kolom `peran` user di tabel `profiles` menjadi **`penjual`**.
  3. Frontend otomatis menyinkronkan `no_hp` ke profil personal (jika sebelumnya kosong) dan membuatkan **Alamat Asal Pengiriman Toko** (`POST /api/v1/alamat` dengan `is_toko: true`).
  4. Frontend memanggil `activateStore()` + `setAppMode('toko')` lalu langsung mengarahkan user ke `/toko` **tanpa harus logout/login ulang**!

### 3.2 Dashboard Toko (`/toko`)
- **File Frontend:** `frontend/src/modules/toko/screens/TokoScreen.tsx`
- **Fungsi:**
  - Menjadi pusat kendali penjual saat berada di **Mode Toko**.
  - Menampilkan ringkasan metrik operasional toko (pesanan masuk, produk aktif, saldo dompet).
  - Menyediakan tombol cepat untuk beralih kembali ke **Mode Personal** (belanja) dan pintu masuk ke seluruh menu toko: Produk Saya, Pesanan Masuk, Jurnal Kebun, Dompet, **Laporan Penjualan**, Chat Pembeli, serta seluruh **Pengaturan Toko**.

### 3.3 Identitas & Foto Profil Toko (`foto_toko`)
- **File Frontend:** `frontend/src/modules/toko/screens/IdentitasTokoScreen.tsx`
- **Fungsi:**
  - Memuat profil toko saat ini (`GET /api/v1/toko/saya`).
  - Memungkinkan penjual mengubah **Nama Toko**, **Alamat Toko**, **Nomor HP**, **Jam Operasional**, dan mengunggah **Foto Profil Toko (`foto_toko`)**.
  - Alur upload foto toko sama efisiennya dengan foto profil: **crop 1:1 → kompresi maks 600px (kualitas 80%) → upload ke Supabase Storage (`foto-tanaman`) → simpan URL via `PUT /api/v1/toko`**.

### 3.4 Pengaturan Kurir, Packing & Estimasi Proses
- **File Frontend:** `frontend/src/modules/toko/screens/PengirimanTokoScreen.tsx`
- **Fungsi:**
  - **Pilihan Kurir Aktif (`kurir_aktif`):**
    - `jne` — JNE Reguler / YES
    - `sicepat` — SiCepat REG / BEST
    - `jnt` — J&T Express EZ
    - `gosend` — Instan / Same Day (dalam kota)
  - **Pilihan Opsi Packing (`packing_aktif`):**
    - `standar` — Packing Standar (**Rp 0**)
    - `kardus` — Kardus Tebal (**+Rp 10.000**)
    - `kayu` — Packing Kayu untuk tanaman spesimen (**+Rp 25.000**)
  - **Estimasi Proses (`estimasi_proses`):** default `1-2 hari kerja`.
  - **Validasi Pintar:** tombol toggle mencegah penjual mematikan seluruh kurir atau seluruh opsi packing — **minimal 1 kurir dan 1 packing harus tetap aktif** agar toko selalu bisa menerima pesanan.

### 3.5 Pengaturan Ambil Sendiri di Toko (Pickup)
- **File Frontend:** `frontend/src/modules/toko/screens/PengambilanTokoScreen.tsx`
- **Fungsi:**
  - Menyediakan tombol `Switch` untuk mengaktifkan/menonaktifkan layanan **Ambil Sendiri (`aktif_ambil_sendiri`)**.
  - Menyediakan kolom **Catatan Pickup (`catatan_pickup`)**, misalnya petunjuk lokasi kebun atau instruksi *"Tunjukkan kode pesanan saat mengambil tanaman"*.
  - Disimpan ke `toko_profil` melalui `PUT /api/v1/toko`.

### 3.6 Laporan Penjualan Toko
- **File Frontend:** `frontend/src/modules/toko/screens/LaporanPenjualanScreen.tsx`
- **Cara Kerja:**
  - Mengambil seluruh pesanan masuk milik toko melalui `listOrders('toko')` (`GET /api/v1/pesanan?scope=toko`).
  - Menyediakan **3 Filter Periode**: **Semua**, **Hari Ini**, dan **7 Hari Terakhir**.
  - Menghitung analitik secara otomatis dan efisien dengan React `useMemo` (pesanan berstatus `dibatalkan` & `kedaluwarsa` otomatis dikecualikan):
    - **Total Omzet:** dijumlahkan hanya dari status pesanan yang sudah lunas (`dibayar`, `diproses`, `dikirim`, `selesai`).
    - **Rata-rata Nilai Pesanan** (`omzet / jumlah pesanan lunas`).
    - **Jumlah Pesanan Lunas vs Menunggu Bayar**.
    - **Statistik Metode Pengiriman:** berapa pesanan lewat **Kurir** vs **Ambil Sendiri**.
    - **Total Pot Terjual** dan **Peringkat Produk Terlaris** (diurutkan dari jumlah pot terjual terbanyak beserta total pendapatannya).

---

## Ringkasan Cepat Tabel & API yang Dipakai Bagian Indah

| Fitur | Endpoint Backend | Tabel Database |
|---|---|---|
| Login, Register, Google OAuth, Reset Password | Supabase Auth (`/auth/v1/...`) | `auth.users` → trigger `public.profiles` |
| Ambil & Edit Profil + Foto Profil | `GET /api/v1/me`, `PUT /api/v1/me` | `public.profiles` |
| Upload Foto Profil & Foto Toko | `POST /api/v1/media/upload` | Supabase Storage (`foto-tanaman`) |
| Buku Alamat & Alamat Asal Toko | `GET/POST/PUT/DELETE /api/v1/alamat` | `public.alamat` |
| Aktivasi Buka Toko | `POST /api/v1/toko/buka` | `public.toko_profil` & `public.profiles` |
| Identitas, Kurir, Packing, & Ambil Sendiri | `GET /api/v1/toko/saya`, `PUT /api/v1/toko` | `public.toko_profil` |
| Laporan Penjualan Toko | `GET /api/v1/pesanan?scope=toko` | `public.pesanan` & `public.pesanan_item` |

---

## Poin Kunci yang Wajib Diingat Saat Ditanya Dosen

1. **Keamanan Login & Profil:**
   - Autentikasi memakai **Supabase Auth (JWT)** dan diverifikasi ulang oleh **Backend Go via JWKS** (`exp`, `iss`, `aud` selalu diperiksa).
   - User **tidak bisa memanipulasi peran** (`pembeli` → `penjual`) lewat `PUT /api/v1/me` karena ditolak validasi backend; status penjual hanya aktif resmi lewat `POST /api/v1/toko/buka`.
2. **Keamanan Alamat:**
   - Setiap operasi CRUD alamat divalidasi berdasarkan `user_id` dari JWT (tidak bisa mengakses alamat user lain), dan flag `is_toko: true` hanya boleh dibuat/diubah oleh penjual.
3. **Kualitas UX & Efisiensi:**
   - Foto profil & foto toko selalu di-crop **1:1** dan dikompresi ke **600px** sebelum upload.
   - Alamat menggunakan peta gratis **OpenStreetMap + Leaflet** untuk pin koordinat akurat (dipakai untuk ongkir).
   - Mode **Personal ↔ Toko** disimpan persisten di perangkat sehingga pemilik toko langsung masuk ke workspace toko saat membuka ulang aplikasi.
   - Laporan penjualan langsung memisahkan pesanan lunas, pending, membuang pesanan batal/kedaluwarsa, serta menampilkan produk terlaris secara real-time.

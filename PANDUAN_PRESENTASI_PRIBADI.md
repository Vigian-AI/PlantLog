# Panduan Belajar & Catatan Presentasi Lengkap — PlantLog (Diselaraskan dengan `jobdesk.md`)

> **Catatan Pribadi untuk Indah:** File ini dibuat khusus sebagai pegangan belajar sebelum dan saat presentasi. Seluruh isi disusun berdasarkan kode asli PlantLog dan diselaraskan 1-per-1 dengan **`jobdesk.md`** (pembagian 3 orang: **Indah**, **Vigian**, dan **Wahyu**).
> *(File ini bersifat lokal/pribadi, tidak perlu di-`git add` atau di-push ke repository tim.)*

---

## 1. Elevator Pitch — Cara Memperkenalkan PlantLog (30 Detik)

> *"Selamat pagi/siang Bapak/Ibu dan teman-teman. Kami memperkenalkan **PlantLog**, sebuah aplikasi **marketplace tanaman hias sekaligus jurnal perawatan kebun** yang berjalan lintas platform di **Android, iOS, dan Web**.*
> *PlantLog mengusung konsep **Unified User Marketplace** (seperti Shopee khusus tanaman hias) yang dipadukan dengan **Mode Personal & Mode Toko persisten** (seperti DANA Personal / DANA Bisnis). Artinya, setiap pengguna yang mendaftar bisa langsung berbelanja dari berbagai toko, dan kapan saja bisa mengaktifkan fitur **Buka Toko** (1 akun : 1 toko) untuk berjualan, mencatat jurnal pertumbuhan tanaman, serta mengelola pesanan dan omzet toko dalam satu akun yang sama."*

---

## 2. Tech Stack Lengkap (Apa Saja yang Dipakai & Kenapa)

Bagian ini menjawab pertanyaan paling sering muncul dari penguji: *"Ini dibuat pakai bahasa apa? React JS atau React Native? Supabase itu apa?"*

### 2.1 Bahasa Pemrograman

| Bahasa | Lokasi | Kegunaan Utama |
|---|---|---|
| **TypeScript (`.ts` / `.tsx`)** | `frontend/` | Bahasa utama Frontend. Versi JavaScript dengan tipe data ketat (*static typing*) agar struktur data API & komponen UI konsisten dan minim bug. |
| **Go / Golang (`1.25`)** | `backend/` | Bahasa utama Backend REST API. Sangat cepat, konsumsi memori rendah, mendukung *goroutine* untuk background job, dan hasil build-nya berupa 1 binary ringan. |
| **SQL (PostgreSQL)** | `backend/migrations/` | Mendefinisikan **16 tabel relasional**, **Row Level Security (RLS)**, **Trigger** (`handle_new_user`), dan **Stored Procedure / RPC** atomik (`checkout_pesanan`, `batal_pesanan`, `release_expired_pesanan`). |
| **HTML / CSS / JS** | Komponen Peta | Dipakai di dalam `WebView` / `iframe` untuk merender peta interaktif **Leaflet.js + OpenStreetMap**. |

---

### 2.2 Frontend — *"Pakai React JS atau React Native?"*

**Jawaban cepat & tepat:**
> *"Frontend PlantLog menggunakan **React Native** dengan framework **Expo (SDK 58)** berbasis **React 19** dan **TypeScript**. Untuk tampilan Web, Expo memanfaatkan **`react-native-web`** sehingga **satu codebase** bisa langsung berjalan di **Android, iOS, dan Browser Web**."*

Rincian library utama di `frontend/package.json`:

| Teknologi / Library | Versi | Peran di PlantLog |
|---|---|---|
| **React & React DOM** | `19.3` | Library inti pembuat komponen UI berbasis state & hooks (`useState`, `useEffect`, `useMemo`, `useContext`). |
| **React Native** | `0.88` | Framework membangun aplikasi mobile native Android/iOS dengan React. |
| **React Native Web** | `0.21` | Mengubah komponen React Native (`View`, `Text`, `Pressable`, `ScrollView`) agar bisa dirender di web browser. |
| **Expo** | `~58.1` | Platform pengembangan React Native (dev server Metro, modul kamera/galeri, notifikasi, audio, hingga build APK via EAS). |
| **Expo Router** | `~58.0` | Routing berbasis struktur folder/file (*file-based routing*, mirip Next.js) di `frontend/src/app/`. |
| **NativeWind v4 + Tailwind CSS v3** | `4.2` / `3.4` | Styling UI memakai utility class Tailwind (termasuk dukungan tema **Terang / Gelap / Sistem** dengan prefix `dark:`). |
| **TanStack React Query** | `5.x` | Mengelola pengambilan data dari API (*server state*), *caching*, auto-refetch, dan status loading/error (misal di `useAlamat.ts`). |
| **Supabase JS (`@supabase/supabase-js`)** | `2.x` | Koneksi ke **Supabase Auth** (Email, Google OAuth, Reset Password) dan query langsung untuk beberapa fitur (Chat, Ulasan, Wishlist). |
| **AsyncStorage & Expo SecureStore** | — | Menyimpan sesi login, cache profil, dan preferensi **Mode Aplikasi (`personal` / `toko`)** di perangkat. |
| **Expo Image Picker & Image Manipulator** | — | Memilih/memotret gambar (termasuk crop 1:1 untuk foto profil/toko) dan mengompresi gambar (maks lebar 600px, kualitas 80%) sebelum upload. |
| **Expo Audio (`expo-audio`)** | `58.x` | Memutar efek suara transaksi sukses (`payment-success.wav`) & penarikan dompet sukses (`payout-success.wav`). |
| **Expo Notifications** | `58.x` | Menangani notifikasi lokal/push di perangkat. |
| **React Native WebView + Leaflet.js + OpenStreetMap** | — | Peta interaktif gratis untuk memilih titik pin alamat (`OpenStreetMapPicker`) & melacak pengiriman kurir (`OrderTrackingMap`), dibantu **Nominatim** untuk *reverse geocoding* (koordinat → teks alamat). |
| **React Native SVG & Expo Google Fonts** | — | Ikon 3D SVG kustom (`Icon3D.tsx`) dan font khas botani (`Fraunces`, `Karla`, `IBM Plex Mono`). |

---

### 2.3 Backend — Golang REST API (Arsitektur Modular Monolith)

Backend berada di folder `backend/` dan berjalan pada port **`8080`** (`backend/cmd/api/main.go`). Arsitekturnya adalah **Modular Monolith**: satu aplikasi server, namun kodenya dipisah tegas per modul domain (`internal/modules/<modul>`) dengan pola **Handler → Service → Repository**.

| Komponen / Package | Fungsi di PlantLog |
|---|---|
| **Go Standard Library (`net/http`)** | Web server & routing REST API modern bawaan Go tanpa framework berat — cepat, stabil, dan mudah diuji (*unit test* memakai `httptest`). |
| **`pgx/v5` (`pgxpool`)** | Driver PostgreSQL performa tinggi dengan *connection pooling*. Jika `DATABASE_URL` belum diset, backend otomatis memakai *fallback* ke Supabase REST API. |
| **`golang-jwt/jwt/v5`** | Memverifikasi **JWT Token** dari Supabase Auth menggunakan **JWKS** (kunci publik asimetris) atau HS256 secret. |
| **`google/uuid`** | Validasi dan pembuatan UUID. |
| **Middleware (`internal/platform/httpx`)** | 1. **Recover**: menangkap panic agar server tidak crash.<br>2. **RequestID**: menempelkan ID unik di setiap request untuk pelacakan log.<br>3. **RequestLogger (`log/slog`)**: log JSON terstruktur.<br>4. **CORS**: mengizinkan akses dari frontend web.<br>5. **Rate Limiter**: membatasi request global (20 RPS) dan lebih ketat di endpoint auth (5 RPS) untuk mencegah spam/brute-force. |
| **Background Scheduler (`internal/platform/scheduler`)** | Menjalankan goroutine otomatis tiap **1 menit** (`release-expired-pesanan`) untuk membatalkan pesanan yang melewati batas waktu bayar dan mengembalikan stok tanaman. |

---

### 2.4 Apa Itu Supabase & Perannya di PlantLog?

**Supabase** adalah platform **Backend-as-a-Service (BaaS)** open-source berbasis **PostgreSQL**. Di PlantLog, Supabase dipakai untuk **3 fungsi utama**:

1. **Supabase Auth (Autentikasi):**
   - Mengelola akun pengguna: Daftar (Email/Password), Login Email, **Google OAuth**, Lupa/Reset Password (Recovery Link & OTP), serta menerbitkan **JWT Access Token & Refresh Token**.
   - Terhubung ke trigger database `handle_new_user()` sehingga begitu user mendaftar, baris profilnya otomatis dibuat di tabel `public.profiles`.
2. **Supabase PostgreSQL (Database Relasional):**
   - Menyimpan **16 tabel relasional** (dari `profiles`, `alamat`, `toko_profil`, hingga `pesanan`, `pembayaran`, `percakapan`).
   - Dilengkapi **Row Level Security (RLS)** untuk isolasi data per pengguna.
   - Dilengkapi **Stored Procedure / RPC** untuk operasi kritis yang harus **atomik** (seperti pengurangan stok saat checkout).
3. **Supabase Storage (Object Storage Cloud):**
   - Menyimpan seluruh file gambar dalam 2 bucket:
     - `foto-tanaman` → foto produk tanaman, **foto profil pengguna**, dan **foto profil toko**.
     - `foto-jurnal` → foto dokumentasi perkembangan tanaman di jurnal kebun.

---

### 2.5 Payment Gateway, Peta, & Deployment

| Layanan / Tool | Fungsi |
|---|---|
| **Midtrans** | Provider pembayaran Virtual Account & QRIS (mendukung webhook produksi `POST /api/v1/webhook/pembayaran`, dilengkapi **mode Dummy/Simulasi** agar demo presentasi bisa menuntaskan pembayaran secara instan). |
| **OpenStreetMap + Leaflet + Nominatim** | Peta open-source gratis untuk pilih pin alamat pembeli/toko & tracking kurir. |
| **Docker (`backend/Dockerfile`)** | Containerisasi backend Go dengan *multi-stage build* (image produksi berbasis Alpine Linux + `HEALTHCHECK` ke `/health`). |
| **EAS Build (`frontend/eas.json`)** | Layanan build cloud Expo untuk menghasilkan file **APK Android** (`preview`) dan **Android App Bundle** (`production`). |

---

## 3. Diagram Arsitektur & Alur Data

```mermaid
flowchart LR
    U["Pengguna\n(Android / iOS / Web)"] --> FE["Frontend\nReact Native + Expo\n(TypeScript + NativeWind)"]

    FE -- "1. Login / Register / Google OAuth\n/ Reset Password" --> SAuth["Supabase Auth\n(Terbitkan JWT)"]
    FE -- "2. HTTP API + Header\nAuthorization: Bearer JWT" --> BE["Backend REST API\nGolang (:8080)"]

    BE -- "3. Verifikasi Token\nvia JWKS" --> SAuth
    BE -- "4. Query & RPC Atomik\n(pgxpool / REST)" --> DB["Supabase PostgreSQL\n(16 Tabel + RLS + RPC)"]
    BE -- "5. Upload Foto" --> Store["Supabase Storage\n(foto-tanaman, foto-jurnal)"]
    BE -- "6. Tagihan & Webhook" --> Mid["Midtrans / Simulasi Bayar"]
    FE -- "Pin Alamat & Tracking" --> OSM["OpenStreetMap + Leaflet"]
```

---

## 4. Bedah Lengkap Berdasarkan `jobdesk.md` (3 Anggota Tim)

Struktur berikut mengikuti **100% urutan dan cakupan di `jobdesk.md`**. Bagian **1 (Indah)** dibahas secara mendalam sampai ke logika kode, validasi, dan API-nya agar kamu siap jika diuji secara teknis. Bagian **2 (Vigian)** dan **3 (Wahyu)** juga dirangkum lengkap agar kamu menguasai keseluruhan sistem.

---

### BAGIAN 1: INDAH — Mulai dari Login (Autentikasi, Profil, Alamat & Operasional/Pengaturan Toko)

> **Posisi strategis bagian Indah saat presentasi:** Kamu adalah **pembuka presentasi**, yang menjelaskan bagaimana pengguna masuk ke sistem, mengamankan sesi/token, mengelola identitas & alamat berbasis peta, hingga mengaktifkan serta mengatur operasional tokonya sendiri.

#### 1A. Autentikasi & Sesi Pengguna (`auth`)

| Fitur di `jobdesk.md` | File Utama | Penjelasan Teknis untuk Presentasi |
|---|---|---|
| **Halaman Login (Email & Google OAuth)** | `frontend/src/modules/auth/screens/LoginScreen.tsx`<br>`GoogleAuthButton.tsx`<br>`AuthShell.tsx` | Validasi email & password wajib diisi sebelum request. Mendukung login Email/Password lewat `supabase.auth.signInWithPassword` dan **Google OAuth** lewat `supabase.auth.signInWithOAuth` (di web pakai redirect browser, di mobile pakai deep link `plantlog://`). |
| **Halaman Daftar Akun Baru** | `frontend/src/modules/auth/screens/RegisterScreen.tsx` | Mendaftarkan akun baru beserta metadata `nama` & `no_hp`. Trigger SQL `handle_new_user()` di Supabase otomatis mengisi tabel `public.profiles` dengan peran awal `pembeli`. |
| **Lupa & Reset Kata Sandi** | `ForgotPasswordScreen.tsx`<br>`ResetPasswordScreen.tsx` | `ForgotPasswordScreen` mengirim tautan pemulihan dengan **cooldown 60 detik** anti-spam dan menyediakan opsi input **kode OTP**. `ResetPasswordScreen` sangat tangguh karena mendukung 4 cara pemulihan sesi sekaligus: sesi aktif/OTP, **PKCE code exchange** (`?code=...`), **token_hash** (`?token_hash=...&type=recovery`), dan **URL hash token** (`#access_token=...`). |
| **State Autentikasi & Mode Persisten (`personal` / `toko`)** | `frontend/src/modules/auth/hooks/AuthProvider.tsx`<br>`AuthGuard.tsx` | React Context pusat yang mengelola: `session`, `user`, `profile`, `hasStore`, `isSeller`, dan `appMode` (`personal` \| `toko`).<br>- Menyimpan preferensi mode di `AsyncStorage`/`localStorage` (`plantlog_app_mode`) sehingga saat buka ulang / login kembali, pemilik toko langsung masuk ke workspace terakhir (**ala DANA Bisnis**).<br>- Menyinkronkan scope keranjang per user (`setCartUserScope`) & memasang interceptor token otomatis ke API client (`setAuthTokenProvider`).<br>- Memiliki **cache profil lokal** & fallback Supabase jika jaringan bermasalah.<br>- `AuthGuard` melindungi halaman privat agar tamu diarahkan ke login. |
| **Backend Verifikasi JWT/JWKS & `/api/v1/me`** | `backend/internal/modules/auth/` (`verifier.go`, `middleware.go`, `handler.go`, `service.go`, `repository.go`, `model.go`) | - Middleware `Authenticate` mengambil Bearer Token, memverifikasi tanda tangan kriptografi JWT menggunakan **JWKS** Supabase.<br>- Endpoint `GET /api/v1/me` mengambil profil user dari PostgreSQL (`pgxpool` atau REST fallback).<br>- Endpoint `PUT /api/v1/me` memvalidasi `nama` (wajib, maks 100 karakter), `no_hp` (6–25 karakter), dan `foto_profil`.<br>- **Keamanan anti-eskalasi peran:** Decoder JSON menolak field asing sehingga request yang mencoba mengirim `{"peran": "penjual"}` ditolak dengan HTTP **400 Bad Request** (diuji di `handler_test.go`).<br>- Dilindungi **Auth Rate Limiter** lebih ketat (5 RPS, burst 10). |

---

#### 1B. Profil & Buku Alamat (`auth` & `alamat`)

| Fitur di `jobdesk.md` | File Utama | Penjelasan Teknis untuk Presentasi |
|---|---|---|
| **Halaman Profil, Ubah Nama/No HP & Foto Profil** | `frontend/src/modules/auth/screens/ProfileScreen.tsx` | - Menampilkan data akun, jumlah alamat tersimpan, switcher tema (**Sistem / Terang / Gelap**), status toko, dan tombol logout.<br>- **Alur Upload Foto Profil (`foto_profil`):** pilih gambar dari galeri dengan crop **1:1** (`expo-image-picker`) → kompresi lebar maks **600px**, kualitas **0.8** (`expo-image-manipulator`) → upload ke backend `/api/v1/media/upload` (bucket `foto-tanaman`) → simpan URL lewat `PUT /api/v1/me`.<br>- Jika akun sudah punya toko dan mengubah No HP di profil, nomor HP toko otomatis ikut disinkronkan. |
| **Buku Alamat Pembeli + Pin Lokasi Peta** | `AlamatListScreen.tsx`<br>`AlamatFormScreen.tsx`<br>`AlamatForm.tsx`<br>`useAlamat.ts`<br>`OpenStreetMapPicker.tsx` | - Menggunakan **TanStack React Query** (`useAlamatList`, `useCreateAlamat`, `useUpdateAlamat`, `useDeleteAlamat`) untuk manajemen cache & refresh otomatis.<br>- Mendukung banyak alamat (Rumah, Kantor, dll.) dan menandai alamat utama.<br>- Dilengkapi **Pin Peta Interaktif OpenStreetMap + Leaflet.js**: pengguna bisa geser pin atau klik tombol GPS, lalu koordinat `latitude`/`longitude` dan alamat otomatis terisi via *reverse geocoding* Nominatim. Koordinat ini dipakai saat checkout untuk menghitung ongkir & jarak ambil sendiri. |
| **Alamat Asal Pengiriman Toko** | `frontend/src/modules/auth/screens/StoreAddressScreen.tsx` | Halaman khusus penjual untuk menyimpan/memperbarui alamat lokasi kebun/gudang dengan flag **`is_toko: true`**. Menjadi titik asal perhitungan ongkos kirim kurir. |
| **Backend CRUD Alamat (`/api/v1/alamat`)** | `backend/internal/modules/alamat/` (`module.go`, `handler.go`, `service.go`, `repository.go`, `model.go`) | 5 endpoint terproteksi JWT: `GET /api/v1/alamat`, `GET /api/v1/alamat/{id}`, `POST /api/v1/alamat`, `PUT /api/v1/alamat/{id}`, `DELETE /api/v1/alamat/{id}`.<br>- Validasi kepemilikan ketat: user A tidak bisa melihat, mengubah, atau menghapus alamat user B.<br>- Validasi khusus: flag `is_toko: true` hanya boleh dibuat/diubah oleh akun yang memiliki peran penjual (`ErrForbidden` jika bukan penjual).<br>- Validasi panjang label (≤50), penerima (≤100), no HP (6–25), alamat lengkap (5–500 karakter). |

---

#### 1C. Operasional, Pengaturan & Identitas Toko (`toko`)

| Fitur di `jobdesk.md` | File Utama | Penjelasan Teknis untuk Presentasi |
|---|---|---|
| **Aktivasi Buka Toko** | `frontend/src/modules/toko/screens/BukaTokoScreen.tsx` | Formulir aktivasi toko: Nama Toko (default otomatis `"Kebun <Nama>"`), Alamat Lengkap, Kota/Kabupaten, Provinsi, Kode Pos, No HP/WA, dan Jam Buka.<br>Saat submit menjalankan **4 langkah otomatis**:<br>1. Memanggil `POST /api/v1/toko/buka` (membuat baris di `toko_profil` & memperbarui status penjual).<br>2. Sinkronisasi `no_hp` ke profil personal jika sebelumnya kosong.<br>3. Otomatis membuat alamat asal pengiriman (`is_toko: true`) di tabel `alamat`.<br>4. Memanggil `activateStore()` + `setAppMode('toko')` dan langsung masuk ke `/toko` **tanpa perlu login ulang**. |
| **Dashboard Toko** | `frontend/src/modules/toko/screens/TokoScreen.tsx` | Pusat operasional penjual: ringkasan pesanan masuk, jumlah produk aktif, saldo dompet, tombol **beralih ke Mode Personal**, serta navigasi cepat ke seluruh menu operasional & pengaturan toko. |
| **Identitas Toko & Foto Profil Toko (`foto_toko`)** | `frontend/src/modules/toko/screens/IdentitasTokoScreen.tsx` | Mengubah nama toko, alamat toko, no HP, jam operasional, serta upload **Foto Profil Toko (`foto_toko`)** dengan alur crop 1:1 → kompresi 600px → upload Supabase Storage → simpan ke `PUT /api/v1/toko`. |
| **Pengaturan Kurir & Packing** | `frontend/src/modules/toko/screens/PengirimanTokoScreen.tsx` | Penjual memilih kurir yang dilayani (**JNE Reguler/YES**, **SiCepat REG/BEST**, **J&T Express EZ**, **Instan/Same Day**), opsi packing (**Standar Rp 0**, **Kardus Tebal +Rp 10.000**, **Packing Kayu +Rp 25.000**), dan **Estimasi Proses** (misal `1-2 hari kerja`). Validasi UI mencegah penjual menonaktifkan semua kurir atau semua packing (minimal 1 aktif). |
| **Pengaturan Ambil Sendiri (Pickup)** | `frontend/src/modules/toko/screens/PengambilanTokoScreen.tsx` | Toggle `Switch` mengaktifkan/menonaktifkan layanan **Ambil Sendiri di Kebun/Toko** (`aktif_ambil_sendiri`) serta mengatur **Catatan Pickup** bagi pembeli (disimpan via `PUT /api/v1/toko`). |
| **Laporan Penjualan Toko** | `frontend/src/modules/toko/screens/LaporanPenjualanScreen.tsx` | Mengambil data pesanan masuk (`GET /api/v1/pesanan?scope=toko`) dan mengolah analitik secara *real-time* (`useMemo`) dengan filter **Semua / Hari Ini / 7 Hari Terakhir**:<br>- Total **Omzet Lunas** (dari status `dibayar`, `diproses`, `dikirim`, `selesai`) & rata-rata nilai order.<br>- Jumlah pesanan lunas vs menunggu bayar.<br>- Perbandingan metode **Kurir vs Ambil Sendiri**.<br>- Total pot terjual & **peringkat produk terlaris**. |

---

### BAGIAN 2: VIGIAN — Mulai dari Katalog (Katalog Tanaman, Media, Jurnal & Produk Toko)

*(Pahami gambaran besarnya agar kamu bisa menyambungkan estafet presentasi & menjawab pertanyaan lintas modul)*

1. **Katalog Tanaman (`tanaman`):**
   - `CatalogScreen.tsx`: halaman utama belanja pembeli; menampilkan tanaman aktif lintas toko lengkap dengan nama toko, pencarian real-time (debounce), filter kategori (`Semua`, `Daun Hias`, `Sukulen & Kaktus`, `Tanaman Gantung`, `Berbunga`, `Wishlist`), dan ikon keranjang.
   - `PlantDetailScreen.tsx`: galeri foto tanaman, kode spesimen, panduan perawatan (cahaya/air/media), tombol **Kunjungi Toko**, tombol **Wishlist**, **Ulasan Pembeli**, tombol **Chat Penjual**, dan `+ Keranjang` (otomatis dinonaktifkan jika produk milik toko sendiri).
   - `AddPlantScreen.tsx` & backend `backend/internal/modules/tanaman/` (`/api/v1/tanaman`): CRUD katalog tanaman milik penjual dengan pagination, pencarian, dan sorting.
2. **Media & Upload Gambar (`media`):**
   - `MediaUploadScreen.tsx`, `ImagePickerField.tsx`, `frontend/src/modules/media/`: layanan bersama untuk kamera/galeri & kompresi foto (juga dipakai di bagian Indah untuk foto profil & foto toko!).
   - Backend `backend/internal/modules/media/` (`POST /api/v1/media/upload`): validasi tipe & ukuran file lalu mengunggah ke Supabase Storage (`foto-tanaman` / `foto-jurnal`).
3. **Jurnal Kebun (`jurnal`):**
   - `JurnalScreen.tsx`, `JurnalDetailScreen.tsx`, backend `/api/v1/jurnal`: catatan perawatan harian tanaman oleh penjual (penyiraman, pemupukan, foto pertumbuhan) terikat ke pemiliknya.
4. **Etalase Publik & Manajemen Produk Toko (`toko`):**
   - `EtalaseTokoScreen.tsx` (`/toko/etalase/[pemilikId]`): halaman profil publik toko penjual lain beserta semua produk aktifnya.
   - `ManajemenProdukScreen.tsx`: halaman penjual mengatur stok pot, harga, dan mengedit/menonaktifkan produk miliknya.

---

### BAGIAN 3: WAHYU — Mulai dari Pembayaran (Keranjang, Checkout, Pembayaran, Pengiriman, Dompet, Chat & Notifikasi)

*(Pahami gambaran besarnya terutama relasinya dengan bagian Indah — misal alamat & pengaturan kurir yang kamu buat dipakai di sini!)*

1. **Keranjang & Checkout Multi-Toko (`pesanan`):**
   - `CartScreen.tsx` & `cartStore.ts`: keranjang belanja lintas toko yang dikelompokkan otomatis berdasarkan toko.
   - `CheckoutScreen.tsx`: memakai **Buku Alamat** (bagian Indah) & **Pengaturan Kurir/Packing/Pickup** (bagian Indah) untuk menghitung estimasi ongkir (`POST /api/v1/ongkir/estimasi`), **Biaya Platform 5%**, lalu memecah checkout menjadi 1 pesanan per toko.
   - Backend `backend/internal/modules/pesanan/`: memanggil RPC **`checkout_pesanan`** secara atomik (anti stok minus) + memvalidasi **anti self-order** (penjual tidak bisa membeli produknya sendiri).
2. **Pembayaran (`pembayaran`):**
   - `PaymentScreen.tsx`, `QrisCodeCard.tsx`, `PaymentCountdown.tsx`, `sounds.ts`: menampilkan tagihan **Virtual Account & QRIS**, hitung mundur batas bayar, mode **Dummy/Simulasi** (`POST /api/v1/pembayaran/{pesanan_id}/simulasi-bayar`) & siap **Midtrans** (`POST /api/v1/webhook/pembayaran`), serta memutar suara sukses (`payment-success.wav`).
3. **Pesanan & Pelacakan Pengiriman (`pesanan`):**
   - `OrderListScreen.tsx`: 2 tab scope (**Belanjaan Saya** `scope=pembeli` & **Penjualan Toko** `scope=toko`).
   - `OrderDetailScreen.tsx`, `ShippingLabelModal.tsx`, `OrderTrackingMap.tsx`: proses pesanan, cetak label pengiriman thermal, input resi, klaim garansi tanaman, dan **Peta Pantau Pengiriman** (aktif saat status `dikirim`).
4. **Dompet Penjualan Toko (`toko`):**
   - `DompetPenjualanScreen.tsx` & `/api/v1/toko/penarikan`: menampilkan saldo bersih penjual (setelah potongan fee platform 5%), pilihan penarikan ke Bank / E-Wallet, validasi minimum **Rp 10.000**, modal konfirmasi, dan suara sukses (`payout-success.wav`).
5. **Chat & Notifikasi (`chat` & `notifications`):**
   - `ChatListScreen.tsx` (`/chat`) & `ChatRoomScreen.tsx` (`/chat/[id]`): obrolan langsung pembeli–penjual (tabel `percakapan` & `pesan` di Supabase + fallback cache lokal).
   - `frontend/src/modules/notifications/` & backend `/api/v1/notifikasi`: notifikasi in-app & push/local notification untuk update pesanan.

---

## 5. Keterkaitan Bagian Indah dengan Vigian & Wahyu (Nilai Plus Saat Ditanya Kolaborasi Tim!)

Kalau dosen bertanya: *"Bagaimana bagian kamu terhubung dengan bagian teman-temanmu?"* — jawab poin ini:

1. **Auth & JWT (Indah) → Seluruh Aplikasi (Vigian & Wahyu):**
   Semua endpoint privat (tambah tanaman, upload media, jurnal, checkout, pembayaran, dompet, notifikasi) memakai middleware verifikasi JWT dan `AuthProvider` yang dikerjakan di modul `auth`.
2. **Media Upload (Vigian) → Foto Profil & Foto Toko (Indah):**
   Halaman `ProfileScreen` dan `IdentitasTokoScreen` memakai ulang (*reuse*) fungsi `pickImageFromGallery`, `compressImage`, dan `uploadMedia` dari modul `media` sehingga kode upload gambar konsisten dan tidak duplikat.
3. **Buku Alamat + Peta & Pengaturan Toko (Indah) → Checkout & Ongkir (Wahyu):**
   - Koordinat **Alamat Pembeli** & **Alamat Asal Toko (`is_toko: true`)** menjadi input utama perhitungan estimasi ongkir dan batas jarak fitur **Ambil Sendiri** di halaman Checkout.
   - Daftar **Kurir Aktif**, **Opsi Packing**, dan **Toggle Ambil Sendiri** yang diatur penjual di bagian Indah langsung menentukan pilihan pengiriman yang muncul ke pembeli saat checkout.
4. **Data Pesanan Masuk (Wahyu) → Laporan Penjualan Toko (Indah):**
   Halaman `LaporanPenjualanScreen` mengambil data transaksi masuk dari API pesanan (`scope=toko`) untuk menyajikan ringkasan omzet, tren kurir vs pickup, dan produk terlaris.

---

## 6. Daftar 16 Tabel Database (PostgreSQL di Supabase)

Disimpan berurutan di `backend/migrations/001` s.d. `013`:

| No | Tabel | Pemilik Fitur Utama | Fungsi |
|---|---|---|---|
| 1 | `profiles` | **Indah** | Profil akun (`nama`, `no_hp`, `peran`, `foto_profil`), terhubung ke `auth.users`. |
| 2 | `alamat` | **Indah** | Buku alamat pembeli & alamat asal toko (`is_toko`, koordinat lat/lng). |
| 3 | `toko_profil` | **Indah** | Identitas & pengaturan toko (`nama_toko`, `foto_toko`, `jam_buka`, `kurir_aktif`, `packing_aktif`, `estimasi_proses`, `aktif_ambil_sendiri`, `catatan_pickup`). |
| 4 | `tanaman` | Vigian | Katalog produk tanaman (nama, kode spesimen, kategori, harga, stok pot, perawatan, `penjual_id`). |
| 5 | `wishlist` | Vigian | Daftar tanaman favorit pembeli. |
| 6 | `jurnal_tanaman` | Vigian | Catatan perkembangan harian tanaman milik penjual. |
| 7 | `ulasan_tanaman` | Vigian / Wahyu | Rating & ulasan foto satu kali per pesanan selesai. |
| 8 | `keranjang` | Wahyu | Item belanja keranjang multi-toko. |
| 9 | `pesanan` | Wahyu & **Indah** (Laporan) | Header pesanan (pembeli, penjual, ongkir, packing, **fee platform 5%**, status, resi). |
| 10 | `pesanan_item` | Wahyu & **Indah** (Laporan) | Rincian item tanaman per pesanan. |
| 11 | `pembayaran` | Wahyu | Data tagihan VA/QRIS, batas bayar, status lunas. |
| 12 | `klaim_garansi` | Wahyu | Pengajuan klaim garansi tanaman rusak/layu. |
| 13 | `penarikan_toko` | Wahyu | Riwayat pencairan saldo dompet toko ke Bank/E-Wallet. |
| 14 | `notifikasi` | Wahyu | Notifikasi in-app untuk pembeli dan penjual. |
| 15 | `percakapan` | Wahyu | Daftar percakapan chat pembeli–penjual. |
| 16 | `pesan` | Wahyu | Isi pesan chat dalam tiap percakapan. |

---

## 7. Ringkasan Endpoint Backend Utama

| Modul | Endpoint | Keterangan |
|---|---|---|
| **Health** | `GET /health` | Cek kesehatan server & status koneksi database |
| **Auth (Indah)** | `GET /api/v1/me`, `PUT /api/v1/me` | Ambil & perbarui profil (`nama`, `no_hp`, `foto_profil`) |
| **Alamat (Indah)** | `GET/POST /api/v1/alamat`, `GET/PUT/DELETE /api/v1/alamat/{id}` | CRUD buku alamat pembeli & alamat asal toko (`is_toko`) |
| **Toko (Indah & tim)** | `POST /api/v1/toko/buka`, `GET /api/v1/toko/saya`, `PUT /api/v1/toko`, `GET /api/v1/toko/daftar`, `GET /api/v1/toko/{pemilikId}`, `GET/POST /api/v1/toko/penarikan` | Aktivasi toko, profil & pengaturan toko, etalase publik, & penarikan dompet |
| **Tanaman (Vigian)** | `GET/POST /api/v1/tanaman`, `GET/PUT/DELETE /api/v1/tanaman/{id}` | Katalog, pencarian, detail, & CRUD produk |
| **Media (Vigian)** | `POST /api/v1/media/upload` | Upload gambar ke Supabase Storage |
| **Jurnal (Vigian)** | `GET/POST /api/v1/jurnal`, `PUT/DELETE /api/v1/jurnal/{id}` | CRUD jurnal perawatan tanaman |
| **Pesanan (Wahyu)** | `POST /api/v1/ongkir/estimasi`, `POST/GET /api/v1/pesanan`, `GET /api/v1/pesanan/{id}`, `.../batal`, `.../konfirmasi-bayar`, `.../proses`, `.../resi`, `.../selesai`, `.../klaim` | Estimasi ongkir, checkout atomik, & seluruh lifecycle pesanan |
| **Pembayaran (Wahyu)** | `GET /api/v1/pembayaran/{pesanan_id}`, `POST .../simulasi-bayar`, `POST /api/v1/webhook/pembayaran` | Status bayar, simulasi demo, & webhook Midtrans |
| **Notifikasi (Wahyu)** | `GET /api/v1/notifikasi`, `PUT .../baca`, `PUT .../baca-semua` | Daftar & tandai notifikasi terbaca |

---

## 8. Bank Pertanyaan Dosen / Penguji & Jawaban Siap Pakai (Q&A)

### Pertanyaan Umum & Tech Stack
1. **"Ini frontend-nya pakai React JS atau apa?"**
   > *"Bukan React JS murni, Pak/Bu, melainkan **React Native dengan Expo** menggunakan bahasa **TypeScript**. Karena Expo mendukung **`react-native-web`**, satu codebase yang sama bisa jalan di **Android, iOS, dan Web**. Untuk tampilan kami memakai **NativeWind (Tailwind CSS)** dan navigasinya memakai **Expo Router**."*
2. **"Supabase itu apa? Kenapa masih buat backend Golang kalau sudah pakai Supabase?"**
   > *"Supabase adalah platform Backend-as-a-Service berbasis **PostgreSQL** yang kami pakai untuk **Auth, Database, dan Storage**. Kami tetap membangun **Backend Golang** agar seluruh logika bisnis penting dan keamanan dikontrol di server — seperti verifikasi JWT via JWKS, pencegahan manipulasi peran, validasi anti self-order, perhitungan ongkir & fee platform 5%, rate limiter, webhook Midtrans, serta scheduler otomatis tiap 1 menit untuk melepas stok pesanan kadaluarsa."*
3. **"Aplikasinya sudah bisa jadi APK Android?"**
   > *"Sudah siap. Kami sudah menyiapkan konfigurasi `app.json` (package `com.plantlog.app` + deep link `plantlog://`), `eas.json` untuk build APK via **EAS Build**, serta `Dockerfile` untuk deployment backend Go."*

### Pertanyaan Khusus Bagian Indah (`auth`, `alamat`, `toko`)
4. **"Bagaimana keamanan proses login dan update profil di bagian kamu?"**
   > *"Login ditangani Supabase Auth (Email/Password & Google OAuth) yang menerbitkan **JWT**. Setiap request ke `/api/v1/me` dan `/api/v1/alamat` wajib menyertakan Bearer Token yang diverifikasi backend Go melalui **JWKS**. Pada `PUT /api/v1/me`, backend hanya mengizinkan field `nama`, `no_hp`, dan `foto_profil` — jika ada request yang mencoba menyisipkan field `peran` untuk menaikkan hak akses menjadi penjual, backend langsung menolak dengan HTTP 400. Selain itu endpoint auth dipasang rate limiter khusus 5 request/detik."*
5. **"Bagaimana cara kerja fitur Lupa/Reset Password?"**
   > *"User memasukkan email di halaman Lupa Password (ada jeda cooldown 60 detik agar tidak spam). Sistem mengirim email pemulihan dari Supabase Auth. User bisa langsung klik tautan recovery atau memasukkan kode OTP. Halaman `ResetPasswordScreen` sudah mendukung pertukaran sesi PKCE (`?code=`), `token_hash`, maupun hash token agar lancar di Web maupun Mobile."*
6. **"Bagaimana cara kerja Buku Alamat dan kenapa pakai OpenStreetMap?"**
   > *"Pembeli bisa menyimpan banyak alamat melalui CRUD `/api/v1/alamat` yang datanya terisolasi per user ID. Kami mengintegrasikan peta interaktif **Leaflet.js + OpenStreetMap** untuk menentukan koordinat latitude/longitude sekaligus mengisi alamat otomatis lewat Nominatim (*reverse geocoding*). Kami memilih OpenStreetMap karena gratis/open-source tanpa kartu kredit seperti Google Maps, namun tetap akurat untuk menghitung ongkir dan jarak ambil sendiri. Untuk alamat asal toko (`is_toko: true`), backend memvalidasi bahwa hanya akun penjual yang boleh menyimpannya."*
7. **"Apa yang terjadi di balik layar saat pengguna klik 'Buka Toko'?"**
   > *"Begitu form Buka Toko disubmit, aplikasi melakukan 4 hal secara berurutan: (1) memanggil `POST /api/v1/toko/buka` untuk membuat profil toko dan mengaktifkan peran penjual, (2) menyinkronkan nomor HP ke profil personal bila masih kosong, (3) otomatis mendaftarkan alamat kebun sebagai alamat asal pengiriman (`is_toko: true`), dan (4) memperbarui state `AuthProvider` serta menyimpan `appMode = 'toko'` di local storage sehingga user langsung masuk ke Dashboard Toko tanpa harus logout/login ulang."*
8. **"Bagaimana mekanisme Mode Personal dan Mode Toko persisten bekerja?"**
   > *"Preferensi mode (`personal` atau `toko`) disimpan di `AsyncStorage` (mobile) / `localStorage` (web) melalui `AuthProvider`. Ketika user membuka aplikasi kembali atau login ulang, jika mode terakhir adalah `toko` dan akun memang punya toko aktif (`hasStore === true`), aplikasi otomatis langsung mengarahkan ke Dashboard Toko (`/toko`). Pengguna tetap bisa kembali ke Mode Personal kapan saja."*
9. **"Bagaimana proses upload Foto Profil & Foto Toko supaya tidak berat?"**
   > *"Sebelum diunggah, gambar yang dipilih user dari galeri di-crop rasio **1:1**, lalu dikompresi di sisi klien menggunakan `expo-image-manipulator` menjadi lebar maksimal **600px** dengan kualitas **80%**. Baru setelah itu diunggah ke backend `/api/v1/media/upload` menuju bucket `foto-tanaman` di Supabase Storage, lalu URL-nya disimpan ke kolom `foto_profil` atau `foto_toko`."*
10. **"Dari mana data di Laporan Penjualan Toko berasal?"**
    > *"Halaman `LaporanPenjualanScreen` mengambil daftar pesanan masuk toko melalui `GET /api/v1/pesanan?scope=toko`, lalu memfilter berdasarkan periode (**Semua**, **Hari Ini**, **7 Hari Terakhir**) dan menghitung secara dinamis omzet dari pesanan berstatus lunas (`dibayar`, `diproses`, `dikirim`, `selesai`), rata-rata order, perbandingan pengiriman kurir vs ambil sendiri, total pot terjual, serta daftar produk terlaris."*

### Pertanyaan Lintas Bagian (Berjaga-jaga Jika Ditanya Bagian Tim Lain)
11. **"Bagaimana mencegah stok minus jika 2 pembeli checkout bersamaan?"**
    > *"Checkout dijalankan lewat Stored Procedure PostgreSQL **`checkout_pesanan`** secara **atomik** di database, sehingga pengecekan dan pengurangan stok terjadi dalam satu transaksi terkunci. Jika pembayaran kadaluarsa, scheduler Go tiap 1 menit otomatis membatalkan pesanan dan mengembalikan stok."*
12. **"Bagaimana jika penjual membeli produk tokonya sendiri?"**
    > *"Dicegah di dua sisi: di frontend tombol `+ Keranjang` dinonaktifkan dengan label 'Produk Toko Anda', dan di backend Go `POST /api/v1/pesanan` menolak transaksi jika `penjual_id == pembeli_id`."*

---

## 9. Urutan Demo Presentasi (Skrip Praktis Bagian Indah)

Ikuti alur ini agar demo kamu lancar ±3–5 menit sebelum estafet ke Vigian:

1. **Pembukaan & Login (`/login`)**
   - Jelaskan singkat konsep PlantLog & tech stack (React Native Expo + Go + Supabase).
   - Tunjukkan halaman Login: ada form Email/Password, tombol **Masuk dengan Google**, link **Daftar**, dan **Lupa Kata Sandi**.
   - Lakukan login ke akun demo.
2. **Profil & Upload Foto Profil (`/profile`)**
   - Tunjukkan info akun, pengaturan **Tema (Sistem / Terang / Gelap)**, edit nama/no HP, dan demonstrasikan/jelaskan fitur **Upload Foto Profil** (crop 1:1 + kompresi otomatis).
3. **Buku Alamat & Pin Peta (`/profile/alamat`)**
   - Buka daftar alamat, klik tambah/ubah alamat, lalu tunjukkan **Peta Interaktif OpenStreetMap** — geser pin untuk memperlihatkan koordinat & alamat terisi otomatis.
4. **Aktivasi / Dashboard Toko & Mode Persisten (`/toko`)**
   - Tunjukkan alur **Buka Toko** (atau masuk ke **Dashboard Toko** jika akun sudah aktif tokonya).
   - Jelaskan fitur **switcher Mode Personal ↔ Mode Toko** yang tersimpan persisten di perangkat.
5. **Pengaturan Toko & Laporan Penjualan**
   - Tunjukkan sekilas:
     - **Identitas Toko** (`/toko/identitas`) — nama toko, jam buka, & upload **foto profil toko**.
     - **Alamat Asal Pengiriman** (`/profile/toko`) — titik awal hitung ongkir.
     - **Pengaturan Pengiriman** (`/toko/pengiriman`) — pilih kurir aktif (JNE/SiCepat/J&T/Instan), opsi packing (Standar/Kardus/Kayu), & estimasi proses.
     - **Pengambilan di Toko** (`/toko/pengambilan`) — toggle ambil sendiri & catatan pickup.
     - **Laporan Penjualan** (`/toko/laporan`) — tunjukkan filter Semua / Hari Ini / 7 Hari, omzet, statistik kurir vs pickup, dan produk terlaris.
6. **Kalimat Transisi ke Anggota Berikutnya (Vigian):**
   > *"Sekian bagian autentikasi, profil, buku alamat, serta pengaturan dan laporan toko dari saya. Selanjutnya, bagaimana pengguna menjelajahi katalog tanaman, mengelola foto media, mencatat jurnal kebun, dan mengatur stok produk toko akan dijelaskan oleh **Vigian**."*

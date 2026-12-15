# Brief Proyek: PlantLog (Katalog & Toko Tanaman Hias)

> Versi 4: mengubah konsep menjadi **unified user (pembeli sekaligus penjual)** dengan alur **"Buka Toko"**, etalase multi-toko, checkout multi-toko ala Shopee, blokir self-order, serta dukungan UI tablet.
> Versi 3: menambahkan styling Tailwind CSS (NativeWind) di frontend.
> Versi 2: menambahkan login, keranjang & pesanan, opsi pengiriman, estimasi ongkir, payment gateway, dan fitur pembeda dari marketplace umum.

## 1. Ringkasan

**PlantLog** adalah aplikasi mobile & tablet untuk koleksi dan marketplace jual beli tanaman hias rumahan. Setiap pengguna terdaftar adalah **akun personal (pembeli)** yang dapat menjelajah katalog dari berbagai toko, melihat etalase toko lain, memesan lintas toko dalam satu checkout (ala Shopee), menghitung ongkir, membayar, dan melacak pengiriman. Pengguna juga dapat mengaktifkan toko sendiri melalui alur **"Buka Toko"** untuk mengelola produk, jurnal kebun, pesanan masuk, dompet, dan laporan penjualan — sambil tetap bisa berbelanja dari toko lain (dengan blokir *self-order*). Pembeda utama dari marketplace umum: **jurnal perkembangan tanaman**, **kartu perawatan**, dan fitur khusus kolektor.

- **Tema:** Hobi & Koleksi
- **Frontend:** React Native (Expo, TypeScript)
- **Styling:** Tailwind CSS lewat NativeWind (`className`)
- **Backend:** Golang (REST API)
- **Database, Storage & Auth:** Supabase (PostgreSQL + Storage + Auth)
- **Arsitektur:** Modular Monolith (backend dan frontend)

### Asumsi cakupan bisnis

- **Multi-toko dengan akun terpadu (Unified User):** satu akun pengguna dapat membeli dari berbagai toko sekaligus membuka 1 toko sendiri via **"Buka Toko"**.
- **Checkout multi-toko ala Shopee:** keranjang dapat berisi produk dari beberapa toko; saat checkout, pesanan dipecah otomatis per toko (masing-masing dengan subtotal, kurir, packing, dan status pengiriman sendiri).
- **Anti self-order:** pengguna tidak dapat membeli atau checkout produk dari tokonya sendiri.
- **Mode Toko ala DANA Bisnis (persisten di local storage):** pengguna yang memiliki toko dapat beralih antara **Mode Personal** dan **Mode Toko**. Preferensi mode disimpan di local storage sehingga saat membuka ulang aplikasi atau login kembali dalam mode toko, pengguna langsung diarahkan ke workspace **Toko Saya**.
- Pembayaran memakai **mode sandbox** (Midtrans) serta dukungan konfirmasi manual (`tunai`, `tf`, `qris`) selama pengembangan.
- Setiap toko mengatur alamat asal pengirimannya sendiri (`is_toko = true` / `toko_profil`).

## 2. Tujuan

- Mengelola data tanaman (CRUD) dan mendokumentasikannya lewat foto.
- Menyediakan alur belanja lengkap: katalog → keranjang → ongkir → bayar → lacak.
- Memberi nilai lebih daripada marketplace umum lewat fitur khusus tanaman.
- Memisahkan frontend dan backend sebagai dua proyek independen (REST API).
- Menerapkan modular monolith: satu unit deploy, modul terpisah jelas.

## 3. Pengguna & Kemampuan

| Status Akun | Hak akses |
|---|---|
| **Akun Personal (Default)** | Jelajah katalog lintas toko, lihat etalase toko lain, wishlist, keranjang multi-toko, checkout, bayar, lacak belanjaan, klaim garansi, dan akses **Buka Toko** |
| **Akun dengan Toko Aktif (Penjual)** | Semua hak Akun Personal + CRUD tanaman tokonya, kelola jurnal kebun, proses pesanan masuk & input resi, dompet & laporan penjualan, atur profil & alamat toko (dilarang membeli produk sendiri) |

## 4. Ruang Lingkup Fitur (per Fase)

### Fase 1: MVP Katalog
| Fitur | Deskripsi |
|---|---|
| CRUD Tanaman | Tambah, lihat, ubah, hapus (khusus penjual) |
| Kamera & Galeri | Ambil foto atau pilih dari galeri; upload ke Supabase Storage lewat backend |
| Grid/CardView | Katalog kartu: foto, nama, harga, stok |
| Pencarian nama | Pencarian berdasarkan `nama_tanaman` (debounce) |
| Login & registrasi | Supabase Auth (email + password, Google opsional); peran pembeli/penjual |
| Profil & alamat | Nama, nomor HP, buku alamat |

### Fase 2: Transaksi
| Fitur | Deskripsi |
|---|---|
| Keranjang | Tambah/ubah/hapus item, validasi stok |
| Checkout & pesanan | Buat pesanan dari keranjang, status pesanan, riwayat |
| Penguncian stok | Stok dikurangi saat checkout, dikembalikan bila pembayaran kedaluwarsa |
| Estimasi ongkir | Daftar kurir/layanan dengan tarif dan estimasi lama kirim |
| Opsi pengiriman | Pilih kurir/layanan, biaya packing tambahan (kayu/kardus) |
| Payment gateway | QRIS, e-wallet, virtual account; status diperbarui lewat webhook |
| Lacak pengiriman | Input resi oleh penjual, pelacakan oleh pembeli |

### Fase 3: Fitur Pembeda
| Fitur | Deskripsi |
|---|---|
| Jurnal perkembangan | Timeline foto per tanaman (daun baru, berbunga); memanfaatkan fitur kamera |
| Kartu perawatan | Cahaya, frekuensi siram, tingkat kesulitan; tampil di detail produk |
| Wishlist & notifikasi restock | Pembeli diberi tahu saat tanaman incaran tersedia kembali |
| Foto spesimen asli | Tanaman langka dijual per item (stok 1) dengan foto tanaman yang sama persis |
| Garansi tiba selamat | Klaim dengan foto bukti kondisi saat diterima |
| Urutkan/filter | Harga, stok, tingkat kesulitan |

### Fase 4: Opsional
- Identifikasi tanaman dengan AI (foto → saran nama dan perawatan)
- Pre-order / daftar tunggu
- Pengingat jadwal siram (notifikasi lokal)
- Barter/tukar tanaman antar kolektor
- Toggle tampilan Grid ↔ List
- Marketplace multi-penjual

## 5. Model Data (Supabase PostgreSQL)

Pola modul awal `nama, angka1, angka2, gambar` tetap dipertahankan pada tabel `tanaman`:
`nama_tanaman`, `harga`, `stok_pot`, `foto_tanaman`.

### Ringkasan tabel

| Tabel | Fungsi |
|---|---|
| `profiles` | Profil pengguna dan status aktivasi toko (terhubung ke `auth.users`) |
| `toko_profil` | Identitas toko per pemilik (`pemilik_id`), jam buka, rekening/QRIS, opsi pickup |
| `alamat` | Buku alamat pembeli dan alamat asal pengiriman toko (`is_toko`) |
| `tanaman` | Katalog tanaman (terikat ke `penjual_id` & `nama_toko`) |
| `wishlist` | Tanaman favorit pembeli |
| `keranjang_item` | Isi keranjang |
| `pesanan` | Header pesanan per toko (`pembeli_id` dan `penjual_id`) |
| `pesanan_item` | Item pesanan (snapshot nama & harga) |
| `pembayaran` | Transaksi di payment gateway |
| `jurnal_tanaman` | Entri foto perkembangan tanaman |

### Skema inti

```sql
-- Profil & peran
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null,
  no_hp text,
  peran text not null default 'pembeli' check (peran in ('pembeli','penjual')),
  created_at timestamptz not null default now()
);

create table alamat (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  label text not null,
  penerima text not null,
  no_hp text not null,
  alamat_lengkap text not null,
  kode_pos text,
  area_id text,               -- ID area dari penyedia ongkir
  latitude numeric(9,6),
  longitude numeric(9,6),
  is_toko boolean not null default false,
  created_at timestamptz not null default now()
);

-- Katalog
create table tanaman (
  id uuid primary key default gen_random_uuid(),
  nama_tanaman text not null,
  harga numeric(12,2) not null check (harga >= 0),
  stok_pot integer not null default 0 check (stok_pot >= 0),
  foto_tanaman text,
  deskripsi text,
  berat_gram integer not null default 500 check (berat_gram > 0),
  panjang_cm integer, lebar_cm integer, tinggi_cm integer,
  tingkat_kesulitan text check (tingkat_kesulitan in ('mudah','sedang','sulit')),
  kebutuhan_cahaya text,
  frekuensi_siram_hari integer,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tanaman_nama on tanaman (lower(nama_tanaman));

create table wishlist (
  user_id uuid references profiles(id) on delete cascade,
  tanaman_id uuid references tanaman(id) on delete cascade,
  primary key (user_id, tanaman_id)
);

-- Transaksi
create table keranjang_item (
  user_id uuid references profiles(id) on delete cascade,
  tanaman_id uuid references tanaman(id) on delete cascade,
  jumlah integer not null check (jumlah > 0),
  primary key (user_id, tanaman_id)
);

create table pesanan (
  id uuid primary key default gen_random_uuid(),
  kode text unique not null,
  pembeli_id uuid not null references profiles(id),
  status text not null default 'menunggu_bayar'
    check (status in ('menunggu_bayar','dibayar','diproses','dikirim','selesai','dibatalkan','kedaluwarsa')),
  subtotal numeric(12,2) not null,
  biaya_packing numeric(12,2) not null default 0,
  ongkir numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  alamat_kirim jsonb not null,           -- snapshot alamat saat checkout
  kurir text, layanan text, estimasi_hari text,
  no_resi text,
  expires_at timestamptz not null,       -- batas bayar, untuk melepas stok
  created_at timestamptz not null default now()
);

create table pesanan_item (
  id uuid primary key default gen_random_uuid(),
  pesanan_id uuid not null references pesanan(id) on delete cascade,
  tanaman_id uuid references tanaman(id) on delete set null,
  nama_tanaman text not null,            -- snapshot
  harga numeric(12,2) not null,          -- snapshot
  jumlah integer not null check (jumlah > 0)
);

create table pembayaran (
  id uuid primary key default gen_random_uuid(),
  pesanan_id uuid not null references pesanan(id),
  gateway text not null,
  referensi text unique not null,
  metode text,
  status text not null default 'pending',
  jumlah numeric(12,2) not null,
  payload jsonb,
  dibayar_pada timestamptz
);

-- Fitur pembeda
create table jurnal_tanaman (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  tanaman_id uuid references tanaman(id) on delete set null,
  judul text,
  catatan text,
  foto text,
  tanggal date not null default current_date,
  created_at timestamptz not null default now()
);
```

### Storage
- Bucket `foto-tanaman` (public read): foto katalog.
- Bucket `foto-jurnal` (public read atau signed URL): foto jurnal dan bukti klaim garansi.

### Keamanan data
- RLS diaktifkan di semua tabel. Pembeli hanya boleh membaca/mengubah data miliknya sendiri.
- Backend memakai koneksi server (service role) dan **tetap memeriksa kepemilikan di kode**, tidak hanya mengandalkan RLS.

## 6. Arsitektur Sistem

```
┌──────────────────┐   HTTPS / JSON    ┌──────────────────────┐        ┌───────────────────┐
│  Mobile App      │ ────────────────► │  Backend (Golang)    │ ─────► │  Supabase         │
│  React Native    │ ◄──────────────── │  Modular Monolith    │ ◄───── │  DB + Storage+Auth│
└──────────────────┘   REST + JWT      └──────────┬───────────┘        └───────────────────┘
        │                                         │
        │ login (Supabase Auth SDK)               ├──────► Penyedia ongkir (Biteship / RajaOngkir)
        └─────────────────────────────────────────┤
                                                  └──────► Payment gateway (Midtrans)
                                                           ▲
                                              webhook ─────┘
```

Alur autentikasi: aplikasi login lewat Supabase Auth → menerima JWT → mengirim JWT di header `Authorization` → backend Go memverifikasi JWT dan membaca peran dari `profiles`.

Struktur repositori:

```
plantlog/
├── backend/     # Golang
├── frontend/    # React Native (Expo)
└── brief.md
```

---

# BAGIAN A: BACKEND (Golang)

## A1. Teknologi

| Komponen | Pilihan |
|---|---|
| Bahasa | Go 1.22+ |
| HTTP Router | chi atau Gin |
| Akses DB | pgx (+ sqlc opsional) |
| Auth | Verifikasi JWT Supabase (middleware) |
| Storage | Supabase Storage via HTTP API |
| Ongkir | Biteship (utama) atau RajaOngkir/Komerce, di balik interface |
| Pembayaran | Midtrans (utama) atau DOKU/Xendit, di balik interface |
| Job terjadwal | goroutine + ticker (atau robfig/cron) untuk melepas stok kedaluwarsa |
| Validasi | go-playground/validator |
| Migrasi | golang-migrate atau SQL manual di Supabase |

## A2. Struktur Modular Monolith

```
backend/
├── cmd/api/main.go              # Entry point, wiring modul
├── internal/
│   ├── modules/
│   │   ├── auth/                # Middleware JWT, profil, peran
│   │   ├── tanaman/             # Katalog, pencarian, wishlist
│   │   ├── media/               # Upload ke Supabase Storage
│   │   ├── keranjang/           # Keranjang pembeli
│   │   ├── pesanan/             # Checkout, status, penguncian stok
│   │   ├── pengiriman/          # Adaptor ongkir, resi, pelacakan
│   │   ├── pembayaran/          # Adaptor gateway, webhook
│   │   └── jurnal/              # Jurnal perkembangan, klaim garansi
│   ├── platform/
│   │   ├── config/  database/  httpx/  logger/  scheduler/
│   └── shared/                  # Util umum (pagination, validator, uang)
├── migrations/
├── .env.example
├── go.mod
└── Dockerfile
```

Setiap modul berisi: `handler.go`, `service.go`, `repository.go`, `model.go`, `module.go`.

**Prinsip modular monolith:**
- Satu binary, satu deployment, tetapi batas modul jelas.
- Modul saling memakai lewat **interface** di `module.go`, bukan dengan menyentuh repository modul lain.
- Arah ketergantungan: `pesanan` → (`keranjang`, `tanaman`, `pengiriman`, `pembayaran`); `tanaman` → `media`; `jurnal` → `media`. Tidak ada ketergantungan terbalik.
- Penyedia ongkir dan gateway dibungkus interface (`OngkirProvider`, `PaymentProvider`) sehingga penyedia bisa diganti tanpa mengubah modul `pesanan`.
- `platform` dan `shared` tidak bergantung pada modul fitur.

## A3. Spesifikasi REST API

Base URL: `/api/v1`. Tanda 🔒 = wajib login, 👑 = khusus penjual.

### Katalog & media
| Method | Endpoint | Deskripsi |
|---|---|---|
| GET | `/tanaman?search=&sort=&page=&limit=` | Daftar tanaman + pencarian |
| GET | `/tanaman/{id}` | Detail tanaman |
| POST/PUT/DELETE | `/tanaman[/{id}]` 👑 | Kelola tanaman |
| POST | `/media/upload` 🔒 | Upload foto (multipart), mengembalikan URL |
| GET/POST/DELETE | `/wishlist[/{tanaman_id}]` 🔒 | Wishlist |

### Akun
| Method | Endpoint | Deskripsi |
|---|---|---|
| GET/PUT | `/me` 🔒 | Profil |
| GET/POST/PUT/DELETE | `/alamat[/{id}]` 🔒 | Buku alamat |

### Transaksi
| Method | Endpoint | Deskripsi |
|---|---|---|
| GET/POST/PUT/DELETE | `/keranjang[/{tanaman_id}]` 🔒 | Keranjang |
| POST | `/ongkir/estimasi` 🔒 | Body: `alamat_id` + daftar item → tarif kurir |
| POST | `/pesanan` 🔒 | Checkout: validasi stok, kunci stok, hitung total, buat transaksi bayar |
| GET | `/pesanan` , `/pesanan/{id}` 🔒 | Riwayat dan detail |
| POST | `/pesanan/{id}/batal` 🔒 | Batalkan (hanya bila belum dibayar) |
| PUT | `/pesanan/{id}/proses` 👑 | Ubah status menjadi diproses |
| PUT | `/pesanan/{id}/resi` 👑 | Input nomor resi, status → dikirim |
| GET | `/pesanan/{id}/lacak` 🔒 | Status pelacakan kurir |
| POST | `/pesanan/{id}/selesai` 🔒 | Pembeli konfirmasi diterima |
| POST | `/webhook/pembayaran` | Notifikasi dari gateway (tanpa JWT, diverifikasi signature) |

### Fitur pembeda
| Method | Endpoint | Deskripsi |
|---|---|---|
| GET/POST/PUT/DELETE | `/jurnal[/{id}]` 🔒 | Entri jurnal perkembangan |
| POST | `/pesanan/{id}/klaim` 🔒 | Klaim garansi tiba selamat (foto bukti) |
| GET | `/health` | Cek status layanan |

**Format respons seragam:**
```json
{ "data": { }, "meta": { "page": 1, "limit": 20, "total": 42 }, "error": null }
```

## A4. Alur Checkout (inti Fase 2)

1. Pembeli memilih alamat → `POST /ongkir/estimasi` menghitung tarif dari berat/dimensi item.
2. Pembeli memilih kurir/layanan → `POST /pesanan`.
3. Dalam **satu transaksi database**: validasi stok, kurangi `stok_pot`, simpan `pesanan` + `pesanan_item` (snapshot nama/harga), set `expires_at`.
4. Backend membuat transaksi di gateway dan mengembalikan token/URL pembayaran.
5. Pembeli membayar; gateway memanggil `/webhook/pembayaran`.
6. Backend memverifikasi signature, mencocokkan jumlah, lalu mengubah status → `dibayar` (idempoten: webhook ganda tidak boleh memproses dua kali).
7. Penjual memproses, mengirim, memasukkan resi → `dikirim`.
8. Pembeli konfirmasi diterima → `selesai`.
9. Job terjadwal: pesanan `menunggu_bayar` yang lewat `expires_at` → `kedaluwarsa` dan stok dikembalikan.

**Aturan penting:**
- Harga dan total dihitung ulang di server; nilai dari aplikasi tidak dipercaya.
- Ongkir dihitung ulang di server saat checkout, bukan memakai angka kiriman klien.
- Status pembayaran hanya berubah dari webhook (atau pengecekan status langsung ke gateway), bukan dari klaim aplikasi.

## A5. Integrasi Eksternal

### Ongkir
| Pilihan | Catatan |
|---|---|
| **Biteship** (disarankan) | 30+ kurir (JNE, J&T, SiCepat, Ninja, AnterAja, Grab, Gojek, TIKI, Pos Indonesia); cek tarif, buat order, lacak. Layanan instan butuh koordinat. |
| **RajaOngkir (Komerce)** | Gunakan API baru (`rajaongkir.komerce.id/api/v1`); API lama RajaOngkir berada di jalur penghentian. Cek ongkir sampai tingkat kecamatan dan cek resi. |

Praktik:
- API key hanya di backend.
- Simpan berat dan dimensi per tanaman (termasuk pot dan kemasan); perhatikan berat volumetrik.
- Tampilkan estimasi lama kirim karena tanaman hidup sensitif terhadap perjalanan lama; periksa kebijakan tiap kurir untuk tanaman hidup sebelum menampilkannya sebagai opsi.
- Cache hasil pencarian area/lokasi untuk menghemat panggilan API.

### Payment gateway
| Pilihan | Catatan |
|---|---|
| **Midtrans** (disarankan) | QRIS, e-wallet (GoPay native, OVO, DANA, ShopeePay), virtual account berbagai bank, minimarket. Sandbox tersedia. |
| DOKU / Xendit | Alternatif; bandingkan biaya di halaman harga resmi (struktur biaya berbeda dan bisa berubah). |

Praktik:
- Mulai dengan sandbox.
- Verifikasi signature webhook, simpan payload mentah di `pembayaran.payload`.
- Pastikan pemrosesan webhook idempoten.
- Kunci server gateway hanya di backend.

## A6. Aturan Validasi

- `nama_tanaman` wajib, maks 100 karakter; `harga` ≥ 0; `stok_pot` ≥ 0 (bulat); `berat_gram` > 0.
- Upload: hanya `jpeg/png/webp`, maks 5 MB, nama file di-generate (UUID).
- Pencarian: `ILIKE %keyword%` pada `nama_tanaman`.
- Hapus tanaman: nonaktifkan (`aktif=false`) bila sudah pernah dipesan, agar riwayat pesanan tetap utuh; hapus foto di Storage hanya bila benar-benar dihapus.
- CORS dan rate limiting dasar; batasi rate khusus endpoint login-terkait dan checkout.

## A7. Variabel Lingkungan

```
PORT=8080
DATABASE_URL=postgres://...supabase.co:5432/postgres
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_JWT_SECRET=...            # atau JWKS URL, sesuai pengaturan proyek
SUPABASE_BUCKET=foto-tanaman
ONGKIR_PROVIDER=biteship
BITESHIP_API_KEY=...
PAYMENT_PROVIDER=midtrans
MIDTRANS_SERVER_KEY=...
MIDTRANS_IS_PRODUCTION=false
PESANAN_BATAS_BAYAR_MENIT=30
```

## A8. Tahapan Pengerjaan Backend

1. Inisialisasi proyek Go, konfigurasi, logger, struktur modul.
2. Koneksi DB (pgx) dan migrasi tabel; aktifkan RLS.
3. Modul `auth` (middleware JWT, peran) dan `media`.
4. Modul `tanaman` (CRUD, pencarian, wishlist).
5. Modul `keranjang` dan `alamat`.
6. Modul `pengiriman` (adaptor ongkir) dan `pembayaran` (adaptor gateway + webhook).
7. Modul `pesanan` (checkout transaksional, status, job kedaluwarsa).
8. Modul `jurnal` dan klaim garansi.
9. Pengujian: unit test service (terutama stok dan total), uji webhook, uji endpoint (Postman/curl).
10. Dockerfile dan deploy (Railway, Fly.io, atau VPS) dengan HTTPS (dibutuhkan untuk webhook).

---

# BAGIAN B: FRONTEND (React Native)

## B1. Teknologi

| Komponen | Pilihan |
|---|---|
| Framework | React Native + Expo (TypeScript) |
| Styling | Tailwind CSS via NativeWind v4 (`className`), `clsx` + `tailwind-merge` untuk util `cn()` |
| Navigasi | Expo Router / React Navigation |
| Auth | `@supabase/supabase-js` (hanya login; kunci publik anon) |
| Kamera & Galeri | `expo-image-picker` |
| Pembayaran | WebView/redirect ke halaman pembayaran gateway |
| Peta (opsional) | `react-native-maps` untuk pin lokasi alamat |
| Notifikasi | `expo-notifications` (restock, status pesanan) |
| HTTP & State | Axios/fetch + TanStack Query; Zustand/Context untuk sesi dan keranjang lokal |

> Frontend hanya memakai kunci **anon** Supabase untuk login. Semua data bisnis lewat backend Go.

## B2. Struktur Modular Monolith

```
frontend/src/
├── app/                      # Entry, navigasi, provider, guard login
├── modules/
│   ├── auth/                 # Login, registrasi, sesi, profil
│   ├── tanaman/              # Katalog, detail, form (penjual), wishlist
│   ├── media/                # Kamera, galeri, upload
│   ├── keranjang/            # Keranjang
│   ├── pesanan/              # Checkout, riwayat, detail, lacak
│   ├── pengiriman/           # Pilih alamat, pilih kurir, ongkir
│   ├── pembayaran/           # Halaman bayar, status pembayaran
│   └── jurnal/               # Timeline jurnal tanaman
├── shared/
│   ├── ui/                   # Button, Card, Input, Badge, Screen, EmptyState (berbasis Tailwind)
│   ├── lib/                  # cn(), format Rupiah, util
│   └── theme/                # Konstanta warna untuk kasus non-className (ikon, status bar)
└── core/
    ├── api/                  # Klien HTTP (base URL, token, error)
    └── supabase/             # Klien Supabase (khusus auth)
```

Setiap modul: `screens/`, `components/`, `hooks/`, `services/`, `types/`, `index.ts`.

**Prinsip:**
- Modul diakses lewat `index.ts`; tidak mengimpor file internal modul lain.
- `pesanan` boleh memakai `keranjang`, `pengiriman`, `pembayaran`; `tanaman` dan `jurnal` memakai `media`.
- Semua panggilan jaringan lewat `services` dan `core/api`.
- Tampilan menyesuaikan peran: menu kelola tanaman/pesanan hanya muncul untuk penjual.
- Styling memakai class Tailwind (`className`); modul fitur menyusun UI dari komponen `shared/ui`, bukan membuat gaya sendiri-sendiri.

## B3. Styling dengan Tailwind (NativeWind)

**Pilihan:** NativeWind **v4** (stabil, berpasangan dengan **Tailwind CSS v3**). NativeWind v5 (Tailwind v4) per dokumentasi resminya masih berstatus release candidate, jadi tidak dipakai untuk awal proyek; migrasi dapat dilakukan terpisah nanti. NativeWind v4 tidak mendukung Tailwind v4, jadi pastikan `tailwindcss` terpasang di versi 3.x. Cek halaman instalasi resmi NativeWind sebelum setup karena kombinasi versi sering berubah.

### Setup

1. Pasang paket:
   ```bash
   npm install nativewind clsx tailwind-merge
   npx expo install react-native-reanimated react-native-safe-area-context
   npm install -D tailwindcss@^3.4.17
   npx tailwindcss init
   ```
2. `tailwind.config.js`:
   ```js
   module.exports = {
     content: ["./src/**/*.{js,jsx,ts,tsx}"],
     presets: [require("nativewind/preset")],
     darkMode: "media",
     theme: {
       extend: {
         colors: {
           primary: {
             50: "#f0fdf4", 100: "#dcfce7", 500: "#22c55e",
             600: "#16a34a", 700: "#15803d", 900: "#14532d",
           },
           danger: "#dc2626",
           warning: "#d97706",
         },
       },
     },
     plugins: [],
   };
   ```
3. `global.css`:
   ```css
   @tailwind base;
   @tailwind components;
   @tailwind utilities;
   ```
4. `babel.config.js`:
   ```js
   module.exports = function (api) {
     api.cache(true);
     return {
       presets: [
         ["babel-preset-expo", { jsxImportSource: "nativewind" }],
         "nativewind/babel",
       ],
     };
   };
   ```
5. `metro.config.js`:
   ```js
   const { getDefaultConfig } = require("expo/metro-config");
   const { withNativeWind } = require("nativewind/metro");

   const config = getDefaultConfig(__dirname);
   module.exports = withNativeWind(config, { input: "./global.css" });
   ```
6. Impor `global.css` satu kali di root layout (`src/app/_layout.tsx`).
7. Buat `nativewind-env.d.ts` di root proyek: `/// <reference types="nativewind/types" />`
8. Jalankan ulang dengan bersihkan cache: `npx expo start -c`.

### Token desain

- Warna, radius, dan tipografi didefinisikan **sekali** di `tailwind.config.js`; komponen tidak boleh memakai kode hex langsung.
- Palet: hijau (`primary`) sebagai warna utama bertema tanaman, netral abu-abu untuk teks dan latar, `danger` untuk hapus/error, `warning` untuk stok menipis.
- Mode gelap memakai varian `dark:`; atur `"userInterfaceStyle": "automatic"` di `app.json` agar mengikuti pengaturan sistem.

### Komponen dasar `shared/ui`

| Komponen | Fungsi |
|---|---|
| `Screen` | Pembungkus layar (safe area, padding, latar) |
| `Button` | Varian: primary, secondary, danger, ghost; status loading/disabled |
| `Input` | Kolom teks dengan label dan pesan error |
| `Card` | Kontainer dasar (dipakai `PlantCard`, kartu pesanan) |
| `Badge` | Label status pesanan, stok menipis/habis, tingkat kesulitan |
| `EmptyState`, `Skeleton` | Keadaan kosong dan placeholder loading |

Util `cn()` menggabungkan class secara aman:
```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
```

Contoh `PlantCard`:
```tsx
<View className="m-1.5 flex-1 overflow-hidden rounded-2xl bg-white dark:bg-neutral-900">
  <Image source={{ uri: foto }} className="aspect-square w-full" />
  <View className="gap-1 p-3">
    <Text numberOfLines={1} className="font-semibold text-neutral-900 dark:text-neutral-50">
      {nama}
    </Text>
    <Text className="text-primary-700 dark:text-primary-500">{rupiah(harga)}</Text>
    <Badge tone={stok <= 3 ? "warning" : "neutral"}>Stok {stok}</Badge>
  </View>
</View>
```

### Aturan styling

- Gunakan `className` untuk hampir semua gaya; `StyleSheet`/`style` hanya untuk nilai dinamis atau animasi.
- Tailwind di React Native adalah **subset**: utility khusus web (misalnya `hover:`, `grid`) tidak tersedia. Grid katalog tetap memakai `FlatList numColumns={2}`; tata letak memakai flexbox.
- Area sentuh minimal sekitar 44 px (misalnya `h-11`) untuk tombol dan elemen yang bisa diketuk.
- Bayangan (`shadow-*`) tampil berbeda di iOS dan Android; uji di kedua platform.
- Urutkan class otomatis dengan `prettier-plugin-tailwindcss` (opsional) dan aktifkan IntelliSense Tailwind di editor.

## B4. Rancangan Layar

**Umum / Pembeli**
1. Login & Registrasi
2. Katalog (Home): search bar + grid kartu, ikon wishlist
3. Detail Tanaman: foto, harga, stok, kartu perawatan, tombol keranjang
4. Keranjang
5. Checkout: pilih alamat → pilih kurir (tarif + estimasi) → ringkasan biaya
6. Pembayaran: WebView gateway → layar status
7. Riwayat Pesanan & Detail (status, resi, lacak, konfirmasi diterima, klaim garansi)
8. Wishlist
9. Jurnal Tanaman (timeline) + form entri (kamera/galeri)
10. Profil & Buku Alamat

**Penjual**
11. Kelola Tanaman (daftar + form tambah/ubah dengan kamera/galeri)
12. Daftar Pesanan Masuk (proses, input resi)
13. Pengaturan Toko (alamat asal pengiriman)

## B5. Fungsi Kamera & Galeri

- **Form tanaman (penjual):** foto katalog.
- **Jurnal (pembeli):** foto perkembangan tanaman.
- **Klaim garansi:** foto bukti kondisi tanaman saat diterima.
- **Alur:** pilih sumber → izin → pratinjau → kompres → `POST /media/upload` → URL dipakai pada request berikutnya.
- Tangani penolakan izin dengan pesan jelas.

## B6. Pengalaman Pengguna Penting

- **Grid/CardView:** `FlatList` dengan `numColumns={2}`; pencarian dengan debounce ±400 ms.
- **Checkout:** tampilkan rincian subtotal, packing, ongkir, total; angka akhir selalu berasal dari server.
- **Pembayaran:** setelah WebView selesai, ambil status terbaru dari backend (jangan percaya hasil di klien saja); tampilkan hitung mundur batas bayar.
- Status UI konsisten: loading, kosong, error, dan offline.

## B7. Variabel Lingkungan

```
EXPO_PUBLIC_API_URL=http://<ip-lokal>:8080/api/v1
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
```

## B8. Tahapan Pengerjaan Frontend

1. Setup Expo + TypeScript, struktur modular, klien API.
2. Setup NativeWind, token tema, dan komponen dasar `shared/ui`.
3. Modul `auth` (login/registrasi, penyimpanan sesi aman).
4. Modul `media`, lalu `tanaman` (katalog, detail, form penjual).
5. Pencarian dan grid.
6. Modul `keranjang`, `pengiriman`, `pesanan`.
7. Modul `pembayaran` (WebView + status).
8. Modul `jurnal`, wishlist, kartu perawatan.
9. Notifikasi, mode gelap, pengujian di perangkat nyata (iOS dan Android), perapihan UI.

---

## 7. Urutan Pengerjaan Keseluruhan

1. Siapkan Supabase (tabel, bucket, Auth, RLS).
2. **Fase 1:** backend + frontend katalog dan login → uji.
3. **Fase 2:** keranjang, ongkir, pembayaran sandbox, pesanan → uji alur penuh dengan webhook (butuh URL publik/HTTPS, misalnya lewat tunnel saat pengembangan).
4. **Fase 3:** jurnal, kartu perawatan, wishlist/restock, garansi.
5. **Fase 4:** fitur opsional sesuai waktu.
6. Deploy backend; arahkan `EXPO_PUBLIC_API_URL` dan URL webhook ke produksi.

## 8. Risiko & Catatan

| Risiko | Mitigasi |
|---|---|
| Stok ganda terjual | Pengurangan stok dalam satu transaksi DB dengan penguncian baris |
| Webhook terlambat/ganda | Pemrosesan idempoten, pengecekan status langsung ke gateway |
| Perubahan API/tarif penyedia | Bungkus dengan interface; cek dokumentasi dan harga resmi sebelum integrasi |
| Tanaman rusak saat kirim | Opsi packing ekstra, estimasi lama kirim, garansi tiba selamat |
| Cakupan terlalu besar | Kerjakan per fase; Fase 1 dan 2 sudah merupakan produk utuh |
| Konflik versi NativeWind/Tailwind | Pakai NativeWind v4 + Tailwind v3.x; pinned version; cek dokumentasi resmi sebelum upgrade |
| Kebocoran kunci rahasia | Service role, server key gateway, dan API key ongkir hanya di backend |

## 9. Kriteria Keberhasilan

- **Fase 1:** CRUD tanaman, foto kamera/galeri, grid + pencarian, dan login berfungsi dengan data di Supabase.
- **Fase 2:** pembeli dapat checkout, melihat estimasi ongkir, membayar (sandbox), dan status pesanan berubah otomatis lewat webhook; stok tidak pernah negatif.
- **Fase 3:** jurnal perkembangan dan kartu perawatan tampil dan berfungsi.
- Backend dan frontend terpisah, masing-masing mengikuti batas modul yang jelas.
- Tampilan konsisten memakai Tailwind (NativeWind) dengan token tema dan komponen `shared/ui`, serta berjalan baik di iOS dan Android.
- Tidak ada kunci rahasia di sisi aplikasi mobile.

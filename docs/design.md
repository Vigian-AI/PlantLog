# Design System & UI/UX Blueprint: PlantLog

Dokumen ini mendefinisikan sistem desain, palet warna, tipografi, sistem ikon buatan sendiri (*custom SVG*), serta blueprint tata letak antarmuka **PlantLog** dengan mengadopsi struktur tata letak dari [`docs/reference/image.png`](./reference/image.png) namun **mempertahankan seluruh palet warna botanical PlantLog yang sudah ada**.

---

## 1. Arah Visual & Adaptasi Referensi

Referensi [`docs/reference/image.png`](./reference/image.png) memberikan pola e-commerce modern yang bersih, terstruktur, dan ramah pengguna:
- **Home / Katalog**: Sapaan personal di header + ikon aksi kanan (Notifikasi/Pesan & Keranjang ber-badge), search bar pill, banner sorotan horizontal, strip kategori ikon, grid kartu produk 2 kolom (ponsel) / 3–4 kolom (tablet) dengan badge & tombol wishlist bulat, serta bottom navigation bar 5 item.
- **Detail Produk**: Galeri foto besar dengan indikator titik, harga & badge di bawah foto, info toko + ulasan/perawatan, dan sticky bottom bar (*Chat/Toko*, *+ Keranjang*, *Beli Sekarang*).
- **Keranjang & Checkout**: Checkbox *Pilih Semua* / per item, pengelompokan per toko (ala Shopee), stepper jumlah `- 1 +`, banner info/voucher, dan sticky checkout bar.
- **Pesanan**: Header bersih, filter tanggal/status, kartu pesanan dengan `#Kode`, status pill berwarna lembut, preview produk, dan tombol aksi ganda (*Ulasan/Klaim* + *Detail Pesanan*).
- **Notifikasi**: Tab kategori (*Transaksi*, *Promo*, *Info*, *Ulasan*) dan kartu notifikasi dengan ikon status serta preview item.

Seluruh tata letak tersebut diadaptasi menggunakan **warna botanical hangat PlantLog** (kertas krem `#FBF7EC`, kanvas hangat `#F3EDE0`, tinta hutan `#1C2A22`, hijau daun `#4A6B4C`, dan aksen terakota `#A8532C`), bukan warna abu-abu/kuning/biru bawaan gambar referensi.

---

## 2. Palet Warna (Dipertahankan dari `colors.ts` & `tailwind.config.js`)

### Mode Terang (Light Mode)
| Token | Hex | Penggunaan |
|---|---|---|
| `canvas` | `#F3EDE0` | Latar belakang utama layar |
| `paper` | `#FBF7EC` | Permukaan kartu, header, bottom bar, input |
| `ink` | `#1C2A22` | Teks utama, tombol aksi primer, header aktif |
| `moss` | `#51624F` | Teks sekunder, label kategori, subjudul |
| `leaf` | `#4A6B4C` | Aksen primer botanical, status aktif, CTA sekunder |
| `muted` | `#7C8A78` | Placeholder, metadata, label non-aktif |
| `rust` | `#A8532C` | Harga produk, badge toko/promo, aksen hangat |
| `border` | `#D9CFBB` | Garis tepi input & tombol sekunder |
| `line` | `#E7DFCF` | Garis pemisah tipis (*divider*) & border kartu |
| `image-fallback` | `#E4DDCE` | Latar belakang kontainer foto produk |
| `danger` | `#B83B2A` | Error, hapus, stok habis, badge notifikasi |
| `warning` | `#C97A2B` | Peringatan, batas waktu bayar |
| `success` | `#3F7A4D` | Status selesai, pembayaran lunas, konfirmasi |

### Mode Gelap (Dark Mode)
| Token | Hex | Penggunaan |
|---|---|---|
| `canvas-dark` | `#111915` | Latar belakang utama layar |
| `paper-dark` | `#19231D` | Permukaan kartu, header, bottom bar |
| `ink-dark` | `#F2ECE1` | Teks utama |
| `moss-dark` | `#A4B8A3` | Teks sekunder |
| `leaf-dark` | `#6B9A6E` | Aksen primer & tombol aktif |
| `muted-dark` | `#859683` | Metadata & placeholder |
| `rust-dark` | `#DE8258` | Harga & aksen hangat |
| `border-dark` | `#2C3B31` | Garis tepi input |
| `line-dark` | `#233028` | Divider tipis |
| `image-fallback-dark` | `#212D25` | Latar belakang foto |

---

## 3. Tipografi, Radius, & Spasi

### Tipografi (Sudah Terpasang)
- **Display / Judul Besar (`font-display`):** `Fraunces_600SemiBold` — digunakan untuk nama aplikasi, judul layar, dan judul kartu hero.
- **Body (`font-body`):** `Karla_400Regular` — teks deskripsi, catatan, input.
- **SemiBold / Bold (`font-medium`, `font-bold`):** `Karla_600SemiBold` / `Karla_700Bold` — label tombol, harga, judul produk.
- **Mono / Metadata (`font-mono`):** `IBMPlexMono_400Regular` — kode spesimen, label uppercase, status badge, hitung mundur.

### Radius & Elevasi (Mengikuti Referensi)
- **Search Bar & Pill Filter:** `rounded-full` (`9999px`) atau `rounded-2xl` (`16px`).
- **Kartu Produk & Kartu Pesanan:** `rounded-2xl` (`16px`) dengan border `1px` `line` (`#E7DFCF` / `#233028`) pada permukaan `paper`.
- **Hero / Banner Promo:** `rounded-3xl` (`24px`) dengan latar `ink` (`#1C2A22`) atau `leaf` (`#4A6B4C`) serta aksen lingkaran botanical transparan.
- **Tombol Aksi Utama:** `rounded-xl` (`12px`) hingga `rounded-full`, tinggi minimal `44px` (`h-11`) untuk kenyamanan sentuh.

---

## 4. Sistem Ikon Buatan Sendiri (Custom SVG)

Seluruh ikon UI utama dibuat **sendiri** menggunakan `react-native-svg` di [`frontend/src/shared/ui/Icon3D.tsx`](../frontend/src/shared/ui/Icon3D.tsx) dengan gaya seragam (gradien lembut botanical & proporsi `viewBox="0 0 64 64"` atau outline-duotone `24x24`), tanpa bergantung pada paket ikon generik untuk elemen utama.

### Ikon yang Sudah Ada (`Icon3D.tsx`)
`plant`, `truck`, `wallet`, `shield`, `box`, `location`, `receipt`, `store`, `alarm`, `camera`, `heart`, `heartMuted`, `bell`, `search`, `book`, `person`, `back`, `refresh`, `check`, `close`, `flash`, `qr`, `bank`, `tag`, `phone`, `home`, `send`, `gallery`, `alert`, `arrowRight`.

### Ikon Custom Baru yang Perlu Ditambahkan
Untuk melengkapi UI referensi [`docs/reference/image.png`](./reference/image.png):
| Nama Ikon | Fungsi di UI | Gaya Visual |
|---|---|---|
| `cart` | Tombol keranjang di header & checkout | Keranjang belanja botanical dengan aksen `ink`/`leaf` |
| `cartPlus` | Aksi cepat tambah ke keranjang | Keranjang dengan tanda `+` warna `leaf` |
| `chat` | Tombol chat/kunjungi toko di Detail Produk | Gelembung pesan dengan aksen `moss`/`leaf` |
| `star` | Rating / spesimen unggulan | Bintang ber-gradien `warning`/`rust` |
| `filter` | Filter urutan & status di Katalog/Pesanan | Garis corong/slider warna `ink` |
| `chevronDown` | Dropdown filter tanggal/status | Panah bawah halus |
| `dots` | Menu opsi (`...`) di Detail Produk | Tiga titik horizontal |
| `ticket` | Banner promo / voucher potongan | Kupon bergerigi warna `leaf`/`rust` |
| `grid` | Ikon dashboard / etalase toko | 4 kotak simetris |

---

## 5. Blueprint Layar Utama (Adaptasi Referensi + Fitur PlantLog)

### 5.1. Katalog Personal (Home)
Mengacu pada layar 1 referensi:
- **Header:** Kiri menampilkan sapaan (`Selamat datang, <Nama>`) + subjudul `JELAJAH TANAMAN`; kanan menampilkan tombol **Notifikasi** (`bell`) dan **Keranjang** (`cart` + badge jumlah `rust`).
- **Search Bar:** Input berbentuk pill dengan ikon `search` di kiri dan tombol `close` saat terisi.
- **Banner Sorotan (Horizontal Scroll):**
  - Kartu `ink` dengan aksen lingkaran `leaf`/`rust`: mis. *"Koleksi Spesimen Pilihan"* atau *"Punya Kebun? Buka Toko Gratis"* (jika belum punya toko).
- **Strip Kategori Ikon (Horizontal):**
  - 5 tombol ikon bulat `paper` + border `line`: `Semua`, `Mudah`, `Sedang`, `Sulit`, `Terlaris`.
- **Grid Produk (`Featured Products`):**
  - Kartu `paper` (`rounded-2xl`): foto (`image-fallback`), badge tingkat kesulitan/stok di kiri atas, tombol wishlist bulat (`heart` / `heartMuted`) di kanan atas, nama tanaman, nama toko (dapat diklik ke **Etalase Toko**), harga (`rust`), dan tombol `+ Keranjang` (atau `"Produk Toko Anda"` nonaktif jika milik sendiri).

### 5.2. Detail Produk
Mengacu pada layar 2 referensi:
- **Top Bar:** Tombol `back`, judul `Detail Tanaman`, tombol `dots`.
- **Galeri Foto:** Kartu foto besar `rounded-2xl` di atas `image-fallback` dengan indikator titik dan panah geser.
- **Info Utama:** Badge tingkat kesulitan, harga besar (`rust`), info stok, judul (`font-display`), tombol wishlist (`heart`).
- **Kartu Toko & Perawatan:** Nama toko + tombol **"Kunjungi Toko"** menuju Etalase Toko, serta kartu perawatan (cahaya, frekuensi siram, deskripsi).
- **Sticky Bottom Bar:** Tombol ikon `chat`/toko + tombol sekunder `Add to Cart` + tombol primer `ink` `Beli Sekarang`.

### 5.3. Keranjang & Checkout Multi-Toko
Mengacu pada layar 3 referensi:
- **Top Bar:** `back`, `Keranjang`, ikon `bell` & `cart`.
- **Kontrol Pilih Semua:** Checkbox pilih semua produk.
- **Daftar Item Dikelompokkan per Toko (ala Shopee):**
  - Header tiap toko (`store` + nama toko + subtotal toko).
  - Baris item: checkbox, thumbnail foto, judul, harga (`rust`), dan stepper `- 1 +`.
- **Banner Info / Pengiriman:** Strip tint `leaf/10` (mis. info estimasi packing/ongkir).
- **Sticky Bottom Bar:** Total estimasi di kiri + tombol primer `ink` `Checkout (N)` di kanan.

### 5.4. Pesanan (Belanjaan Saya & Penjualan Toko)
Mengacu pada layar 4 referensi:
- **Header:** Ikon `grid` / `back`, judul `Pesanan`, dan ikon `cart` / `refresh`.
- **Scope Switcher (jika toko aktif):** `Belanjaan Saya` ↔ `Penjualan Toko`.
- **Filter:** Dropdown/chip status (`Semua`, `Belum Bayar`, `Dikemas`, `Dikirim`, `Selesai`, `Dibatalkan`).
- **Kartu Pesanan:** Header `#Kode` + tanggal & status pill (`leaf`/`warning`/`rust`), thumbnail + nama tanaman + jumlah item, dan 2 tombol bawah (*Klaim / Lacak* sekunder + *Detail Pesanan* primer `ink`).

### 5.5. Mode Toko (ala DANA Bisnis) & Etalase Toko
Mengacu pada pola hub layar 5 referensi:
- **Switcher Mode Persisten:** Tersimpan di local storage (`personal` | `toko`). Jika login kembali dalam mode `toko`, langsung masuk ke `/toko`.
- **Dashboard Toko (`/toko`):** Hero kartu `ink` berisi nama toko & tombol **"Kembali ke Mode Personal"**, ringkasan metrik (Pesanan Masuk, Produk Aktif, Saldo Dompet), serta grid menu operasional (*Pesanan Masuk*, *Produk Saya*, *Jurnal Kebun*, *Dompet*, *Laporan*, *Pengaturan Toko*).
- **Etalase Toko Lain (`/toko/etalase/[pemilikId]`):** Profil toko publik di bagian atas + daftar produk toko tersebut di bawahnya.

### 5.6. Notifikasi
Mengacu pada layar 6 referensi:
- **Tab Filter:** `Semua`, `Transaksi`, `Restock`, `Info`.
- **Kartu Notifikasi:** Ikon status berwarna (`leaf`/`rust`/`warning`), tanggal di kanan atas, judul & deskripsi ringkas, serta kartu preview produk/pesanan di dalamnya.

---

## 6. Aturan Responsif (Mobile & Tablet)

- **Ponsel (`< 768px`):** Katalog 2 kolom, layout 1 kolom vertikal, bottom navigation bar 5 item (`Katalog`, `Pesanan`, `Toko`, `Notifikasi`, `Profil`).
- **Tablet (`>= 768px`):**
  - Katalog 3 kolom (`isTablet`) atau 4 kolom (`isWideTablet`), kontainer `max-w-6xl`/`max-w-7xl`.
  - Detail Produk, Keranjang/Checkout, Profil, Buka Toko, dan Dashboard Toko menggunakan layout **2 kolom** (`flex-row gap-6`).
  - Daftar Pesanan & Buku Alamat menggunakan grid 2–3 kolom.

# Panduan Deployment & Build APK PlantLog

Dokumen ini menjelaskan langkah-langkah untuk melakukan hosting backend Go, mengonfigurasi Supabase, dan melakukan build APK Android (Expo / React Native) agar aplikasi dapat berjalan di perangkat nyata.

---

## 1. Hosting Backend (Go + Docker)

Backend berada di folder `backend/` dan sudah dilengkapi `backend/Dockerfile` (multi-stage build dengan port default `8080` dan endpoint healthcheck `/health`).

### 1.1 Environment Variables Backend

Atur environment variables berikut pada platform hosting (Railway, Render, Fly.io, Google Cloud Run, atau VPS Docker) sesuai `backend/.env.example`:

| Variabel | Keterangan | Contoh |
| --- | --- | --- |
| `PORT` | Port HTTP server | `8080` |
| `LOG_LEVEL` | Level logging (`info`, `debug`, `error`) | `info` |
| `DATABASE_URL` | Connection string PostgreSQL Supabase (pooler) | `postgres://postgres:...@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require` |
| `SUPABASE_URL` | URL project Supabase | `https://<project-ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | Secret key Supabase | `sb_secret_...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key Supabase | `eyJ...` |
| `SUPABASE_JWKS_URL` | Endpoint JWKS untuk verifikasi JWT | `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` |
| `SUPABASE_JWT_SECRET` | Opsional (jika memakai HS256 legacy secret) | *(kosongkan jika pakai JWKS)* |
| `SUPABASE_BUCKET` | Nama bucket foto tanaman | `foto-tanaman` |
| `SUPABASE_JOURNAL_BUCKET` | Nama bucket foto jurnal | `foto-jurnal` |
| `CORS_ALLOWED_ORIGINS` | Origin yang diizinkan | `*` (atau domain web frontend) |
| `RATE_LIMIT_RPS` | Batas request umum per detik | `20` |
| `RATE_LIMIT_BURST` | Burst limit request umum | `40` |
| `AUTH_RATE_LIMIT_RPS` | Batas request endpoint auth per detik | `5` |
| `AUTH_RATE_LIMIT_BURST` | Burst limit endpoint auth | `10` |

### 1.2 Deploy dengan Docker

Jika menggunakan VPS / Docker langsung:

```bash
cd backend
docker build -t plantlog-api .
docker run -d \
  --name plantlog-api \
  --restart unless-stopped \
  -p 8080:8080 \
  --env-file .env \
  plantlog-api
```

Pastikan backend terekspos via **HTTPS** (misalnya melalui reverse proxy Caddy/Nginx atau SSL bawaan PaaS) dan verifikasi healthcheck:

```bash
curl https://api.domain-anda.com/health
```

---

## 2. Konfigurasi Supabase (Auth, Redirect URL & Storage)

1. **Authentication → URL Configuration → Redirect URLs**
   Daftarkan deep link aplikasi (`scheme: "plantlog"` di `frontend/app.json`) agar Google OAuth dan Reset Password berfungsi di APK:
   - `plantlog://`
   - `plantlog://*`
   - `plantlog://reset-password`
   - *(Opsional untuk web)* `https://web.domain-anda.com` dan `https://web.domain-anda.com/reset-password`
2. **Storage Buckets**
   Pastikan bucket `foto-tanaman` dan `foto-jurnal` sudah dibuat di Supabase Storage.

---

## 3. Konfigurasi Frontend & Build APK Android

### 3.1 Environment Variables Frontend

Buat atau perbarui `frontend/.env` (mengacu pada `frontend/.env.example`):

```env
EXPO_PUBLIC_API_URL=https://api.domain-anda.com/api/v1
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>
```

> **Penting:**
> - Jangan gunakan `http://localhost:8080/api/v1` untuk APK, karena `localhost` di Android mengarah ke perangkat HP pengguna sendiri, bukan ke server.
> - Wajib sertakan akhiran `/api/v1` pada `EXPO_PUBLIC_API_URL`.
> - Nilai `EXPO_PUBLIC_*` ditanamkan (*inlined*) saat proses bundling JS, jadi pastikan nilainya sudah benar **sebelum** menjalankan build.

### 3.2 Opsi A — Build APK dengan EAS Build (Direkomendasikan)

1. Pastikan `android.package` sudah ditambahkan pada `frontend/app.json`, misalnya:

   ```json
   "android": {
     "package": "com.plantlog.app",
     "adaptiveIcon": {
       "backgroundColor": "#F3EDE0",
       "foregroundImage": "./assets/android-icon-foreground.png",
       "backgroundImage": "./assets/android-icon-background.png",
       "monochromeImage": "./assets/android-icon-monochrome.png"
     },
     "predictiveBackGestureEnabled": false
   }
   ```

2. Buat `frontend/eas.json` dengan profil `preview` bertipe `apk`:

   ```json
   {
     "cli": {
       "version": ">= 12.0.0"
     },
     "build": {
       "preview": {
         "android": {
           "buildType": "apk"
         },
         "env": {
           "EXPO_PUBLIC_API_URL": "https://api.domain-anda.com/api/v1",
           "EXPO_PUBLIC_SUPABASE_URL": "https://<project-ref>.supabase.co",
           "EXPO_PUBLIC_SUPABASE_ANON_KEY": "<supabase-anon-key>"
         }
       },
       "production": {
         "android": {
           "buildType": "app-bundle"
         }
       }
     }
   }
   ```

   *(Sebaiknya simpan nilai sensitif/environment di **EAS Environment Variables / Secrets** melalui dashboard Expo atau `eas env:create` agar tidak perlu menuliskan key di repositori).*

3. Jalankan build APK:

   ```bash
   cd frontend
   npx eas login
   npx eas build -p android --profile preview
   ```

### 3.3 Opsi B — Build APK Secara Lokal (Android Studio / Gradle)

1. Pastikan `frontend/.env` sudah terisi lengkap dengan URL HTTPS backend.
2. Generate project native Android dan build release APK:

   ```bash
   cd frontend
   npx expo prebuild --platform android
   cd android
   ./gradlew assembleRelease
   ```

3. File APK hasil build berada di:
   `frontend/android/app/build/outputs/apk/release/app-release.apk`

---

## 4. Checklist Verifikasi Setelah Deploy

- [ ] `GET https://api.domain-anda.com/health` mengembalikan status `200 OK`.
- [ ] Katalog tanaman termuat dari backend (bukan data fallback lokal).
- [ ] Login Email & Google OAuth berhasil dan redirect kembali ke `plantlog://`.
- [ ] Upload foto produk/jurnal berhasil tersimpan ke Supabase Storage.
- [ ] Checkout, input resi, cetak label resi, dan ulasan berjalan normal di perangkat Android.

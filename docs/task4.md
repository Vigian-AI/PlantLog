# Daftar Perbaikan Error Handling — PlantLog (`task4.md`)

Dokumen ini mencatat seluruh *error handling* yang belum ada atau belum selesai di sisi **Frontend** dan **Backend**.

---

## 1. Error Handling yang Belum Ada (Frontend)

| ID | Prioritas | Area | Masalah | Lokasi | Status |
|---|---|---|---|---|---|
| E4-01 | **High** | Global Error Boundary | Root layout belum mengekspor `ErrorBoundary` untuk menangkap runtime crash dan menyediakan tombol pemulihan (Muat Ulang / Kembali ke Beranda). | `frontend/src/app/_layout.tsx` | Fixed |
| E4-02 | **High** | Modul Chat | `ChatListScreen` dan `ChatRoomScreen` belum memiliki state `error` & banner error; `ChatRoomScreen` menghapus `draft` sebelum `sendMessage` selesai sehingga pesan hilang bila gagal kirim. | `frontend/src/modules/chat/screens/ChatListScreen.tsx`, `ChatRoomScreen.tsx` | Fixed |
| E4-03 | **High** | Ulasan & Klaim Garansi | `submitPlantReview`, `submitWarrantyClaim`, dan `updateWarrantyClaimStatus` di `OrderDetailScreen` belum memiliki `.catch(...)` untuk menampilkan pesan error ke pengguna. | `frontend/src/modules/pesanan/screens/OrderDetailScreen.tsx` | Fixed |
| E4-04 | **Medium** | Etalase Toko | `getPublicStoreProfile(ownerId).catch(() => null)` menelan error (termasuk `404 Toko tidak ditemukan`) dan tetap merender header default. | `frontend/src/modules/toko/screens/EtalaseTokoScreen.tsx` | Fixed |

---

## 2. Error Handling yang Belum Selesai / Terlalu Diam (Frontend)

| ID | Prioritas | Area | Masalah | Lokasi | Status |
|---|---|---|---|---|---|
| E4-05 | **Medium** | Katalog Offline / Preview | `.catch` pada `CatalogScreen` mengosongkan `setError('')` tanpa memberi info ke pengguna saat beralih ke data preview/offline. | `frontend/src/modules/tanaman/screens/CatalogScreen.tsx` | Fixed |
| E4-06 | **Low** | Validasi Field Form | `BukaTokoScreen` dan `CheckoutScreen` baru memakai satu banner error umum, belum menyorot `fieldErrors` per kolom input. | `BukaTokoScreen.tsx`, `CheckoutScreen.tsx` | Fixed |
| E4-07 | **Low** | Notifikasi | Kegagalan `listOrders` di `fetchUserNotifications` ditelan dengan `catch {}` kosong tanpa status error di `NotificationsScreen`. | `frontend/src/modules/notifications/notificationService.ts`, `NotificationsScreen.tsx` | Fixed |

---

## 3. Error Handling yang Belum Lengkap (Backend)

| ID | Prioritas | Area | Masalah | Lokasi | Status |
|---|---|---|---|---|---|
| E4-08 | **High** | Server Error Logging (502) | Handler `tanaman`, `toko`, `jurnal`, dan `pembayaran` mengembalikan `502 Bad Gateway` tanpa mencatat error Supabase ke log server (`log.Printf`). | `backend/internal/modules/{tanaman,toko,jurnal,pembayaran}/handler.go` | Fixed |
| E4-09 | **Medium** | Ignored Write Errors | `SetOrderSeller` di `pesanan/service.go` dan `PromoteUserToSeller` di `toko/service.go` mengabaikan error (`_ =`), sehingga kegagalan update DB tidak terlacak/tertangani. | `backend/internal/modules/pesanan/service.go`, `backend/internal/modules/toko/service.go` | Fixed |

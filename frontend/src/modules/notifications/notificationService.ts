import { asyncStorageAdapter } from '../../core/supabase/storage';
import type { Icon3DName } from '../../shared/ui';
import { listOrders } from '../pesanan/services/orderService';
import type { Order } from '../pesanan/types';
import { getLocalCatalog } from '../tanaman/services/catalog';

export type NotifCategory = 'transaksi' | 'restock' | 'info';

export type NotificationItem = {
  id: string;
  category: NotifCategory;
  tag: string;
  date: string;
  title: string;
  body: string;
  previewTitle?: string;
  previewSubtitle?: string;
  icon: Icon3DName;
  route?: string;
};

const readStorageKey = (userId: string) => `plantlog_read_notifs_${userId}`;

function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Baru saja';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function mapBuyerOrderToNotif(order: Order): NotificationItem | null {
  const firstItem = order.items?.[0]?.nama_tanaman ?? 'Pesanan Tanaman';
  const date = formatOrderDate(order.created_at);
  switch (order.status) {
    case 'menunggu_bayar':
      return {
        id: `buyer-${order.id}-menunggu_bayar`,
        category: 'transaksi',
        tag: 'MENUNGGU BAYAR',
        date,
        title: `Selesaikan pembayaran ${order.kode}`,
        body: 'Pesanan Anda menunggu pembayaran sebelum batas waktu berakhir.',
        previewTitle: firstItem,
        previewSubtitle: 'Ketuk untuk lihat QRIS / Tagihan',
        icon: 'wallet',
        route: `/pembayaran/${order.id}`,
      };
    case 'dibayar':
    case 'diproses':
      return {
        id: `buyer-${order.id}-${order.status}`,
        category: 'transaksi',
        tag: 'DIPROSES PENJUAL',
        date,
        title: `Pesanan ${order.kode} sedang disiapkan`,
        body: 'Pembayaran telah diterima. Penjual sedang menyiapkan tanaman dengan pelindung aman.',
        previewTitle: firstItem,
        previewSubtitle: 'Pantau progres di Rincian Pesanan',
        icon: 'box',
        route: `/pesanan/${order.id}`,
      };
    case 'dikirim':
      return {
        id: `buyer-${order.id}-dikirim`,
        category: 'transaksi',
        tag: 'DALAM PENGIRIMAN',
        date,
        title: `Pesanan ${order.kode} telah dikirim`,
        body: order.no_resi
          ? `Kurir telah menerima paket dengan resi ${order.no_resi}.`
          : 'Paket sedang dalam perjalanan menuju alamat Anda.',
        previewTitle: firstItem,
        previewSubtitle: 'Buka peta pantau pengiriman',
        icon: 'truck',
        route: `/pesanan/${order.id}`,
      };
    case 'selesai':
      return {
        id: `buyer-${order.id}-selesai`,
        category: 'transaksi',
        tag: 'SELESAI',
        date,
        title: `Pesanan ${order.kode} selesai`,
        body: 'Terima kasih telah berbelanja di PlantLog. Anda dapat mengajukan klaim garansi jika diperlukan.',
        previewTitle: firstItem,
        previewSubtitle: 'Lihat rincian pesanan',
        icon: 'check',
        route: `/pesanan/${order.id}`,
      };
    default:
      return null;
  }
}

function mapSellerOrderToNotif(order: Order): NotificationItem | null {
  if (order.status !== 'dibayar' && order.status !== 'diproses') {
    return null;
  }
  const firstItem = order.items?.[0]?.nama_tanaman ?? 'Pesanan Toko';
  return {
    id: `seller-${order.id}-${order.status}`,
    category: 'transaksi',
    tag: 'PESANAN TOKO',
    date: formatOrderDate(order.created_at),
    title:
      order.status === 'dibayar'
        ? `Pesanan baru ${order.kode} siap diproses`
        : `Pesanan ${order.kode} menunggu resi`,
    body: `Pembeli ${order.alamat_kirim.penerima} menunggu pengiriman dari toko Anda.`,
    previewTitle: firstItem,
    previewSubtitle: 'Buka untuk proses & terbitkan resi otomatis',
    icon: 'store',
    route: `/pesanan/${order.id}`,
  };
}

export type NotificationFetchResult = {
  items: NotificationItem[];
  error?: string;
};

export async function fetchUserNotifications(params: {
  userId?: string;
  hasStore: boolean;
  token?: string;
}): Promise<NotificationFetchResult> {
  const { userId, hasStore, token } = params;
  const list: NotificationItem[] = [];
  const errors: string[] = [];

  if (userId) {
    try {
      const buyerOrders = await listOrders('pembeli', token);
      for (const order of buyerOrders) {
        const item = mapBuyerOrderToNotif(order);
        if (item) list.push(item);
      }
    } catch (err) {
      errors.push(
        err instanceof Error ? err.message : 'Gagal memuat notifikasi pesanan pembeli.',
      );
    }

    if (hasStore) {
      try {
        const sellerOrders = await listOrders('toko', token);
        for (const order of sellerOrders) {
          const item = mapSellerOrderToNotif(order);
          if (item) list.push(item);
        }
      } catch (err) {
        errors.push(
          err instanceof Error ? err.message : 'Gagal memuat notifikasi pesanan toko.',
        );
      }
    }
  }

  const availablePlants = getLocalCatalog().filter((p) => p.stok_pot > 0).slice(0, 2);
  for (const plant of availablePlants) {
    list.push({
      id: `restock-${plant.id}`,
      category: 'restock',
      tag: 'STOK TERSEDIA',
      date: 'Hari ini',
      title: `${plant.nama_tanaman} tersedia (${plant.stok_pot} pot)`,
      body: `Spesimen dari ${plant.nama_toko || 'PlantLog Nursery'} siap dipesan sebelum stok habis.`,
      previewTitle: plant.nama_tanaman,
      previewSubtitle: 'Lihat detail tanaman',
      icon: 'plant',
      route: `/tanaman/${plant.id}`,
    });
  }

  if (!hasStore) {
    list.push({
      id: 'info-buka-toko',
      category: 'info',
      tag: 'INFO AKUN',
      date: 'Info',
      title: 'Satu akun untuk Beli & Jual',
      body: 'Aktifkan toko gratis untuk mulai menjual tanaman Anda di PlantLog.',
      icon: 'store',
      route: '/toko/buka',
    });
  }

  return {
    items: list,
    error: errors.length > 0 ? errors.join(' ') : undefined,
  };
}

export async function getReadNotificationIds(userId = 'guest'): Promise<Set<string>> {
  try {
    const raw = await asyncStorageAdapter.getItem(readStorageKey(userId));
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) ? new Set(arr.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export async function markNotificationRead(id: string, userId = 'guest'): Promise<Set<string>> {
  const current = await getReadNotificationIds(userId);
  current.add(id);
  try {
    await asyncStorageAdapter.setItem(readStorageKey(userId), JSON.stringify(Array.from(current)));
  } catch {
    // Abaikan kegagalan penyimpanan lokal
  }
  return current;
}

export async function markAllNotificationsRead(ids: string[], userId = 'guest'): Promise<Set<string>> {
  const current = await getReadNotificationIds(userId);
  for (const id of ids) current.add(id);
  try {
    await asyncStorageAdapter.setItem(readStorageKey(userId), JSON.stringify(Array.from(current)));
  } catch {
    // Abaikan kegagalan penyimpanan lokal
  }
  return current;
}

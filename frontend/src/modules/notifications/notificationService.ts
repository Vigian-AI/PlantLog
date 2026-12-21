import { apiRequest, getApiUrl } from '../../core/api/client';
import { asyncStorageAdapter } from '../../core/supabase/storage';
import type { Icon3DName } from '../../shared/ui';
import { listOrders } from '../pesanan/services/orderService';
import type { Order } from '../pesanan/types';

export type NotifCategory = 'transaksi' | 'restock' | 'info';

export type NotificationItem = {
  id: string;
  category: NotifCategory;
  tag: string;
  date: string;
  createdAtMs: number;
  title: string;
  body: string;
  previewTitle?: string;
  previewSubtitle?: string;
  icon: Icon3DName;
  route?: string;
  isRemote?: boolean;
  read?: boolean;
};

type RemoteNotification = {
  id: string;
  user_id: string;
  kategori: NotifCategory;
  judul: string;
  pesan: string;
  referensi_id?: string;
  route?: string;
  dibaca: boolean;
  created_at: string;
};

const readStorageKey = (userId: string) => `plantlog_read_notifs_${userId}`;

function formatNotifDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Baru saja';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseTimeMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

function mapRemoteNotif(row: RemoteNotification): NotificationItem {
  const category: NotifCategory =
    row.kategori === 'transaksi' || row.kategori === 'restock' ? row.kategori : 'info';
  const tagMap: Record<NotifCategory, string> = {
    transaksi: 'TRANSAKSI',
    restock: 'RESTOCK',
    info: 'INFO',
  };
  const iconMap: Record<NotifCategory, Icon3DName> = {
    transaksi: 'receipt',
    restock: 'plant',
    info: 'bell',
  };
  return {
    id: row.id,
    category,
    tag: tagMap[category],
    date: formatNotifDate(row.created_at),
    createdAtMs: parseTimeMs(row.created_at),
    title: row.judul,
    body: row.pesan,
    icon: iconMap[category],
    route: row.route,
    isRemote: true,
    read: row.dibaca,
  };
}

function mapBuyerOrderToNotif(order: Order): NotificationItem | null {
  const firstItem = order.items?.[0]?.nama_tanaman ?? 'Pesanan Tanaman';
  const date = formatNotifDate(order.created_at);
  const createdAtMs = parseTimeMs(order.created_at);
  switch (order.status) {
    case 'menunggu_bayar':
      return {
        id: `buyer-${order.id}-menunggu_bayar`,
        category: 'transaksi',
        tag: 'MENUNGGU BAYAR',
        date,
        createdAtMs,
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
        createdAtMs,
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
        createdAtMs,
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
        createdAtMs,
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
    date: formatNotifDate(order.created_at),
    createdAtMs: parseTimeMs(order.created_at),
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
  remoteReadIds: string[];
  error?: string;
};

export async function fetchUserNotifications(params: {
  userId?: string;
  hasStore: boolean;
  token?: string;
}): Promise<NotificationFetchResult> {
  const { userId, hasStore, token } = params;
  if (!userId || !getApiUrl()) {
    return { items: [], remoteReadIds: [] };
  }

  const list: NotificationItem[] = [];
  const remoteReadIds: string[] = [];
  const coveredOrderRefs = new Set<string>();
  const errorSet = new Set<string>();

  try {
    const remoteRows = await apiRequest<RemoteNotification[]>('/notifikasi', {
      method: 'GET',
      token,
    });
    if (Array.isArray(remoteRows)) {
      for (const row of remoteRows) {
        const mapped = mapRemoteNotif(row);
        list.push(mapped);
        if (row.dibaca) {
          remoteReadIds.push(row.id);
        }
        if (row.referensi_id) {
          coveredOrderRefs.add(row.referensi_id);
        }
      }
    }
  } catch (err) {
    errorSet.add(err instanceof Error ? err.message : 'Gagal memuat notifikasi dari server.');
  }

  try {
    const buyerOrders = await listOrders('pembeli', token);
    for (const order of buyerOrders) {
      if (coveredOrderRefs.has(order.id)) continue;
      const item = mapBuyerOrderToNotif(order);
      if (item) list.push(item);
    }
  } catch (err) {
    errorSet.add(
      err instanceof Error ? err.message : 'Gagal memuat notifikasi pesanan pembeli.',
    );
  }

  if (hasStore) {
    try {
      const sellerOrders = await listOrders('toko', token);
      for (const order of sellerOrders) {
        if (coveredOrderRefs.has(order.id)) continue;
        const item = mapSellerOrderToNotif(order);
        if (item) list.push(item);
      }
    } catch (err) {
      errorSet.add(
        err instanceof Error ? err.message : 'Gagal memuat notifikasi pesanan toko.',
      );
    }
  }

  list.sort((a, b) => b.createdAtMs - a.createdAtMs);

  const uniqueErrors = Array.from(errorSet);
  return {
    items: list,
    remoteReadIds,
    error: uniqueErrors.length > 0 ? uniqueErrors.join(' · ') : undefined,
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

export async function markNotificationRead(
  item: NotificationItem,
  userId = 'guest',
  token?: string,
): Promise<Set<string>> {
  if (item.isRemote && getApiUrl()) {
    try {
      await apiRequest(`/notifikasi/${encodeURIComponent(item.id)}/baca`, {
        method: 'PUT',
        token,
      });
    } catch {
      // Tetap tandai di lokal bila panggilan server gagal
    }
  }
  const current = await getReadNotificationIds(userId);
  current.add(item.id);
  try {
    await asyncStorageAdapter.setItem(readStorageKey(userId), JSON.stringify(Array.from(current)));
  } catch {
    // Abaikan kegagalan penyimpanan lokal
  }
  return current;
}

export async function markAllNotificationsRead(
  items: NotificationItem[],
  userId = 'guest',
  token?: string,
): Promise<Set<string>> {
  if (items.some((i) => i.isRemote) && getApiUrl()) {
    try {
      await apiRequest('/notifikasi/baca-semua', {
        method: 'PUT',
        token,
      });
    } catch {
      // Tetap tandai di lokal bila panggilan server gagal
    }
  }
  const current = await getReadNotificationIds(userId);
  for (const item of items) current.add(item.id);
  try {
    await asyncStorageAdapter.setItem(readStorageKey(userId), JSON.stringify(Array.from(current)));
  } catch {
    // Abaikan kegagalan penyimpanan lokal
  }
  return current;
}

import type { Payment } from '../../pembayaran/types';
import { previewPlants } from '../../tanaman/data/previewPlants';
import type { CheckoutPayload, CheckoutResult, Order } from '../types';

const packingFees: Record<string, number> = {
  standar: 0,
  kardus: 10000,
  kayu: 25000,
};

let localOrders: Order[] = [
  {
    id: 'order-preview-1',
    kode: 'PL-20261214-PREVIEW1',
    pembeli_id: 'preview-buyer-1',
    status: 'menunggu_bayar',
    subtotal: 125000,
    biaya_packing: 0,
    ongkir: 0,
    total: 125000,
    alamat_kirim: {
      label: 'Ambil Sendiri',
      penerima: 'Budi Santoso',
      no_hp: '081234567890',
      alamat_lengkap: 'Ambil di Toko (PlantLog Nursery)',
    },
    kurir: 'ambil_sendiri',
    layanan: 'Ambil di Toko',
    estimasi_hari: 'Siap hari ini',
    opsi_packing: 'standar',
    expires_at: new Date(Date.now() + 25 * 60 * 1000).toISOString(),
    created_at: new Date().toISOString(),
    items: [
      {
        id: 'item-1',
        tanaman_id: previewPlants[0]?.id,
        nama_tanaman: previewPlants[0]?.nama_tanaman ?? 'Monstera Deliciosa',
        foto_tanaman: previewPlants[0]?.foto_tanaman,
        harga: 125000,
        jumlah: 1,
      },
    ],
  },
];

let localPayments: Record<string, Payment> = {
  'order-preview-1': {
    id: 'pay-preview-1',
    pesanan_id: 'order-preview-1',
    gateway: 'manual',
    referensi: 'PL-20261214-PREVIEW1',
    metode: 'tunai',
    status: 'pending',
    jumlah: 125000,
    created_at: new Date().toISOString(),
  },
};

export function createPreviewOrder(payload: CheckoutPayload): CheckoutResult {
  const items = payload.items.map((item, idx) => {
    const plant = previewPlants.find((p) => p.id === item.tanaman_id);
    return {
      id: `item-${Date.now()}-${idx}`,
      tanaman_id: item.tanaman_id,
      nama_tanaman: plant?.nama_tanaman ?? 'Tanaman Pilihan',
      foto_tanaman: plant?.foto_tanaman,
      harga: plant?.harga ?? 100000,
      jumlah: item.jumlah,
    };
  });
  const subtotal = items.reduce((sum, item) => sum + item.harga * item.jumlah, 0);
  const biayaPacking = packingFees[payload.opsi_packing] ?? 0;
  const ongkir = payload.kurir === 'ambil_sendiri' ? 0 : payload.ongkir;
  const feePlatform = Math.round(subtotal * 0.05);
  const total = subtotal + biayaPacking + ongkir + feePlatform;
  const id = `order-preview-${Date.now()}`;
  const kode = `PL-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const order: Order = {
    id,
    kode,
    pembeli_id: 'preview-buyer',
    status: 'menunggu_bayar',
    subtotal,
    biaya_packing: biayaPacking,
    ongkir,
    fee_platform: feePlatform,
    total,
    alamat_kirim: payload.alamat_kirim,
    kurir: payload.kurir,
    layanan: payload.layanan,
    estimasi_hari: payload.estimasi_hari,
    opsi_packing: payload.opsi_packing,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
    items,
  };
  localOrders = [order, ...localOrders];

  const metode = payload.metode_pembayaran ?? 'tunai';
  const paymentUrl =
    metode === 'tunai' ? '' : `https://app.sandbox.midtrans.com/snap/v2/vtweb/preview-${kode}`;
  localPayments[id] = {
    id: `pay-preview-${Date.now()}`,
    pesanan_id: id,
    gateway: metode === 'tunai' ? 'manual' : 'midtrans',
    referensi: kode,
    metode,
    status: 'pending',
    jumlah: total,
    payment_url: paymentUrl || undefined,
    created_at: new Date().toISOString(),
  };

  return { pesanan: order, payment_url: paymentUrl, referensi: kode };
}

export function listPreviewOrders(): Order[] {
  return [...localOrders];
}

export function getPreviewOrder(id: string): Order {
  const found = localOrders.find((o) => o.id === id);
  if (!found) {
    throw new Error('Pesanan tidak ditemukan.');
  }
  return found;
}

export function updatePreviewOrder(id: string, patch: Partial<Order>): Order {
  localOrders = localOrders.map((o) => (o.id === id ? { ...o, ...patch } : o));
  return getPreviewOrder(id);
}

export function confirmPreviewPayment(orderId: string): Order {
  const order = updatePreviewOrder(orderId, { status: 'dibayar' });
  const existing = localPayments[orderId];
  if (existing) {
    localPayments[orderId] = {
      ...existing,
      status: 'paid',
      dibayar_pada: new Date().toISOString(),
    };
  }
  return order;
}

export function getPreviewPayment(orderId: string): Payment {
  const found = localPayments[orderId];
  if (!found) {
    throw new Error('Pembayaran tidak ditemukan.');
  }
  return found;
}

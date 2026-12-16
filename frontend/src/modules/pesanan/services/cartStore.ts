import { useSyncExternalStore } from 'react';
import { asyncStorageAdapter } from '../../../core/supabase/storage';
import type { Plant } from '../../tanaman/types';

export type CartItem = {
  tanaman_id: string;
  penjual_id?: string;
  nama_toko?: string;
  nama_tanaman: string;
  foto_tanaman?: string;
  harga: number;
  stok_pot: number;
  jumlah: number;
  selected?: boolean;
};

export type StoreCartGroup = {
  storeKey: string;
  penjual_id?: string;
  nama_toko: string;
  items: CartItem[];
  subtotal: number;
};

export function groupCartByStore(items: CartItem[]): StoreCartGroup[] {
  const map = new Map<string, StoreCartGroup>();
  for (const item of items) {
    const storeKey = item.penjual_id?.trim() || 'plantlog-official';
    const existing = map.get(storeKey);
    const lineTotal = item.harga * item.jumlah;
    if (existing) {
      existing.items.push(item);
      existing.subtotal += lineTotal;
    } else {
      map.set(storeKey, {
        storeKey,
        penjual_id: item.penjual_id,
        nama_toko: item.nama_toko?.trim() || 'PlantLog Nursery',
        items: [item],
        subtotal: lineTotal,
      });
    }
  }
  return Array.from(map.values());
}

const CART_STORAGE_KEY = 'plantlog_cart_items';
let cartItems: CartItem[] = [];
let hydrated = false;
const listeners = new Set<() => void>();

function persistCart() {
  void asyncStorageAdapter.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems)).catch(() => undefined);
}

function hydrateCartOnce() {
  if (hydrated) return;
  hydrated = true;
  void asyncStorageAdapter
    .getItem(CART_STORAGE_KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && cartItems.length === 0) {
        cartItems = parsed as CartItem[];
        for (const listener of listeners) {
          listener();
        }
      }
    })
    .catch(() => undefined);
}

function emit() {
  persistCart();
  for (const listener of listeners) {
    listener();
  }
}

export function getCartItems(): CartItem[] {
  return cartItems;
}

export function addToCart(
  plant: Plant,
  currentUserId?: string,
): { added: boolean; reason?: 'self_order' | 'out_of_stock' } {
  if (currentUserId && plant.penjual_id && plant.penjual_id === currentUserId) {
    return { added: false, reason: 'self_order' };
  }
  const existing = cartItems.find((item) => item.tanaman_id === plant.id);
  if (existing) {
    if (existing.jumlah >= plant.stok_pot) {
      return { added: false, reason: 'out_of_stock' };
    }
    cartItems = cartItems.map((item) =>
      item.tanaman_id === plant.id ? { ...item, jumlah: item.jumlah + 1 } : item,
    );
  } else {
    if (plant.stok_pot <= 0) {
      return { added: false, reason: 'out_of_stock' };
    }
    cartItems = [
      ...cartItems,
      {
        tanaman_id: plant.id,
        penjual_id: plant.penjual_id,
        nama_toko: plant.nama_toko,
        nama_tanaman: plant.nama_tanaman,
        foto_tanaman: plant.foto_tanaman,
        harga: plant.harga,
        stok_pot: plant.stok_pot,
        jumlah: 1,
        selected: true,
      },
    ];
  }
  emit();
  return { added: true };
}

export function updateCartQty(tanamanId: string, delta: number) {
  cartItems = cartItems
    .map((item) => {
      if (item.tanaman_id !== tanamanId) {
        return item;
      }
      const next = Math.min(item.stok_pot, item.jumlah + delta);
      return { ...item, jumlah: next };
    })
    .filter((item) => item.jumlah > 0);
  emit();
}

export function removeFromCart(tanamanId: string) {
  cartItems = cartItems.filter((item) => item.tanaman_id !== tanamanId);
  emit();
}

export function toggleSelectItem(tanamanId: string) {
  cartItems = cartItems.map((item) =>
    item.tanaman_id === tanamanId
      ? { ...item, selected: item.selected === false ? true : false }
      : item,
  );
  emit();
}

export function toggleSelectAll(selected: boolean) {
  cartItems = cartItems.map((item) => ({ ...item, selected }));
  emit();
}

export function clearCart() {
  cartItems = [];
  emit();
}

export function useCart() {
  hydrateCartOnce();
  const items = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getCartItems,
    getCartItems,
  );
  const totalCount = items.reduce((sum, item) => sum + item.jumlah, 0);
  const subtotal = items.reduce((sum, item) => sum + item.harga * item.jumlah, 0);

  return {
    items,
    totalCount,
    subtotal,
    addToCart,
    updateCartQty,
    removeFromCart,
    toggleSelectItem,
    toggleSelectAll,
    clearCart,
  };
}

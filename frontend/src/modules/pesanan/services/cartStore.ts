import { useSyncExternalStore } from 'react';
import type { Plant } from '../../tanaman/types';

export type CartItem = {
  tanaman_id: string;
  nama_tanaman: string;
  foto_tanaman?: string;
  harga: number;
  stok_pot: number;
  jumlah: number;
};

let cartItems: CartItem[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function getCartItems(): CartItem[] {
  return cartItems;
}

export function addToCart(plant: Plant) {
  const existing = cartItems.find((item) => item.tanaman_id === plant.id);
  if (existing) {
    if (existing.jumlah >= plant.stok_pot) {
      return;
    }
    cartItems = cartItems.map((item) =>
      item.tanaman_id === plant.id ? { ...item, jumlah: item.jumlah + 1 } : item,
    );
  } else {
    if (plant.stok_pot <= 0) {
      return;
    }
    cartItems = [
      ...cartItems,
      {
        tanaman_id: plant.id,
        nama_tanaman: plant.nama_tanaman,
        foto_tanaman: plant.foto_tanaman,
        harga: plant.harga,
        stok_pot: plant.stok_pot,
        jumlah: 1,
      },
    ];
  }
  emit();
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

export function clearCart() {
  cartItems = [];
  emit();
}

export function useCart() {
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
    clearCart,
  };
}

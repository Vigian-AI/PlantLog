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
  berat_gram?: number;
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
        nama_toko: item.nama_toko?.trim() || 'Toko Penjual',
        items: [item],
        subtotal: lineTotal,
      });
    }
  }
  return Array.from(map.values());
}

const cartStorageKey = (scope: string) => `plantlog_cart_items_${scope}`;
let activeScope = 'guest';
let cartItems: CartItem[] = [];
let hydratedScope: string | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function persistCart() {
  void asyncStorageAdapter
    .setItem(cartStorageKey(activeScope), JSON.stringify(cartItems))
    .catch(() => undefined);
}

function mergeCartItems(base: CartItem[], incoming: CartItem[], userScope: string): CartItem[] {
  const byId = new Map<string, CartItem>();
  for (const item of base) {
    if (userScope !== 'guest' && item.penjual_id === userScope) continue;
    byId.set(item.tanaman_id, item);
  }
  for (const item of incoming) {
    if (userScope !== 'guest' && item.penjual_id === userScope) continue;
    const existing = byId.get(item.tanaman_id);
    if (existing) {
      byId.set(item.tanaman_id, {
        ...existing,
        jumlah: Math.min(existing.stok_pot, existing.jumlah + item.jumlah),
      });
    } else {
      byId.set(item.tanaman_id, item);
    }
  }
  return Array.from(byId.values());
}

function hydrateCartForScope(scope: string, guestCarryover: CartItem[] = []) {
  if (hydratedScope === scope) return;
  hydratedScope = scope;
  void asyncStorageAdapter
    .getItem(cartStorageKey(scope))
    .then((raw) => {
      if (activeScope !== scope) return;
      let stored: CartItem[] = [];
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          stored = parsed as CartItem[];
        }
      }
      const merged = mergeCartItems(stored, guestCarryover, scope);
      cartItems = merged;
      if (guestCarryover.length > 0) {
        persistCart();
        void asyncStorageAdapter.removeItem(cartStorageKey('guest')).catch(() => undefined);
      }
      notifyListeners();
    })
    .catch(() => undefined);
}

export function setCartUserScope(userId?: string | null) {
  const nextScope = userId?.trim() || 'guest';
  if (activeScope === nextScope && hydratedScope === nextScope) {
    return;
  }
  const guestCarryover = activeScope === 'guest' && nextScope !== 'guest' ? [...cartItems] : [];
  activeScope = nextScope;
  hydratedScope = null;
  cartItems = [];
  notifyListeners();
  hydrateCartForScope(nextScope, guestCarryover);
}

function hydrateCartOnce() {
  hydrateCartForScope(activeScope);
}

function emit() {
  persistCart();
  notifyListeners();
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
        berat_gram: plant.berat_gram ?? 500,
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

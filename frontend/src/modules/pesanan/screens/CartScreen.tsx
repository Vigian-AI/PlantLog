import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { Button, Card, Icon3D } from '../../../shared/ui';
import { ProductThumb } from '../components/ProductThumb';
import { groupCartByStore, useCart } from '../services/cartStore';

export function CartScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();
  const {
    items,
    updateCartQty,
    removeFromCart,
    toggleSelectItem,
    toggleSelectAll,
  } = useCart();

  const storeGroups = useMemo(() => groupCartByStore(items), [items]);
  const selectedItems = useMemo(
    () => items.filter((item) => item.selected !== false),
    [items],
  );
  const allSelected = items.length > 0 && selectedItems.length === items.length;
  const selectedCount = selectedItems.reduce((sum, item) => sum + item.jumlah, 0);
  const selectedSubtotal = selectedItems.reduce(
    (sum, item) => sum + item.harga * item.jumlah,
    0,
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
      {/* Header (Referensi Screen 3: Cart) */}
      <View className="mx-auto w-full max-w-5xl flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/')}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name="back" size={24} />
        </Pressable>
        <Text className="font-display text-lg text-ink dark:text-ink-dark">
          Keranjang Belanja
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifikasi"
          onPress={() => router.push('/notifikasi')}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name="bell" size={22} />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet
            ? 'mx-auto w-full max-w-5xl gap-4 p-6 pb-10'
            : 'gap-3 p-4 pb-8'
        }
      >
        {items.length === 0 ? (
          <Card className="items-center gap-3 rounded-2xl py-12">
            <Icon3D name="cart" size={56} />
            <Text className="font-display text-xl text-ink dark:text-ink-dark">
              Keranjang masih kosong
            </Text>
            <Text className="text-center font-body text-sm text-muted dark:text-muted-dark">
              Jelajahi katalog tanaman dari berbagai toko dan tambahkan ke keranjang.
            </Text>
            <View className="mt-2 w-48">
              <Button
                title="Jelajahi Katalog"
                icon="plant"
                onPress={() => router.replace('/')}
              />
            </View>
          </Card>
        ) : (
          <>
            {/* Pilih Semua Produk */}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: allSelected }}
              onPress={() => toggleSelectAll(!allSelected)}
              className="flex-row items-center gap-3 rounded-2xl border border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark"
            >
              <View
                className={`h-5 w-5 items-center justify-center rounded border ${
                  allSelected
                    ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                    : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                }`}
              >
                {allSelected ? (
                  <Text className="font-bold text-xs text-paper">✓</Text>
                ) : null}
              </View>
              <Text className="font-medium text-sm text-ink dark:text-ink-dark">
                Pilih semua produk ({items.length})
              </Text>
            </Pressable>

            {/* Daftar Item per Toko (ala Shopee) */}
            {storeGroups.map((group) => (
              <Card key={group.storeKey} className="gap-3 rounded-2xl">
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/toko/etalase/[pemilikId]',
                      params: { pemilikId: group.penjual_id || 'plantlog-official' },
                    })
                  }
                  className="flex-row items-center justify-between border-b border-line pb-2.5 dark:border-line-dark"
                >
                  <View className="flex-row items-center gap-2">
                    <Icon3D name="store" size={18} />
                    <Text className="font-bold text-sm text-ink dark:text-ink-dark">
                      {group.nama_toko}
                    </Text>
                  </View>
                  <Text className="font-mono text-xs text-muted dark:text-muted-dark">
                    Subtotal {rupiah(group.subtotal)}
                  </Text>
                </Pressable>

                {group.items.map((item) => {
                  const isChecked = item.selected !== false;
                  return (
                    <View key={item.tanaman_id} className="flex-row items-center gap-3">
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isChecked }}
                        onPress={() => toggleSelectItem(item.tanaman_id)}
                        className={`h-5 w-5 items-center justify-center rounded border ${
                          isChecked
                            ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                            : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                        }`}
                      >
                        {isChecked ? (
                          <Text className="font-bold text-xs text-paper">✓</Text>
                        ) : null}
                      </Pressable>

                      <ProductThumb
                        fotoTanaman={item.foto_tanaman}
                        tanamanId={item.tanaman_id}
                        namaTanaman={item.nama_tanaman}
                        width={54}
                      />

                      <View className="flex-1 gap-0.5">
                        <Text
                          numberOfLines={2}
                          className="font-medium text-sm text-ink dark:text-ink-dark"
                        >
                          {item.nama_tanaman}
                        </Text>
                        <Text className="font-bold text-sm text-rust dark:text-rust-dark">
                          {rupiah(item.harga)}
                        </Text>
                      </View>

                      <View className="items-end gap-1.5">
                        <View className="flex-row items-center gap-1.5">
                          <Pressable
                            onPress={() => updateCartQty(item.tanaman_id, -1)}
                            className="h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark"
                          >
                            <Text className="font-bold text-sm text-ink dark:text-ink-dark">-</Text>
                          </Pressable>
                          <Text className="w-5 text-center font-mono text-xs text-ink dark:text-ink-dark">
                            {item.jumlah}
                          </Text>
                          <Pressable
                            onPress={() => updateCartQty(item.tanaman_id, 1)}
                            className="h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark"
                          >
                            <Text className="font-bold text-sm text-ink dark:text-ink-dark">+</Text>
                          </Pressable>
                        </View>
                        <Pressable onPress={() => removeFromCart(item.tanaman_id)}>
                          <Text className="font-mono text-[10px] text-rust dark:text-rust-dark">
                            Hapus
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </Card>
            ))}

            {/* Info Banner (Referensi Screen 3) */}
            <View className="flex-row items-center gap-2.5 rounded-2xl border border-leaf/30 bg-leaf/10 px-4 py-3">
              <Icon3D name="ticket" size={20} />
              <Text className="flex-1 font-body text-xs text-leaf dark:text-leaf-dark">
                Pesanan dari toko berbeda akan dipisahkan otomatis saat checkout dengan perhitungan ongkir masing-masing.
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      {items.length > 0 ? (
        <View className="border-t border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
          <View className="mx-auto w-full max-w-5xl flex-row items-center justify-between gap-4">
            <View>
              <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">
                Total ({selectedCount} item)
              </Text>
              <Text className="font-bold text-xl text-rust dark:text-rust-dark">
                {rupiah(selectedSubtotal)}
              </Text>
            </View>
            <View className="w-44">
              <Button
                title={`Checkout (${selectedCount})`}
                icon="arrowRight"
                disabled={selectedCount === 0}
                onPress={() => router.push('/checkout')}
              />
            </View>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

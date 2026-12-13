import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { Button, Card } from '../../../shared/ui';
import { createOrder } from '../services/orderService';
import type { PackingOption } from '../types';

const packingOptions: { value: PackingOption; label: string; fee: number; desc: string }[] = [
  { value: 'standar', label: 'Packing Standar', fee: 0, desc: 'Pelindung pot & tisu lembap' },
  { value: 'kardus', label: 'Kardus Tebal', fee: 10000, desc: 'Kardus double wall + sekat pot' },
  { value: 'kayu', label: 'Packing Kayu', fee: 25000, desc: 'Rekomendasi tanaman langka/besar' },
];

export function CheckoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    tanamanId?: string;
    namaTanaman?: string;
    harga?: string;
    jumlah?: string;
  }>();

  const [packing, setPacking] = useState<PackingOption>('kardus');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const qty = Math.max(1, Number(params.jumlah ?? 1) || 1);
  const unitPrice = Number(params.harga ?? 0) || 0;
  const subtotal = unitPrice * qty;
  const shippingFee = 22000;
  const packingFee = useMemo(
    () => packingOptions.find((opt) => opt.value === packing)?.fee ?? 0,
    [packing],
  );
  const estimatedTotal = subtotal + packingFee + shippingFee;

  const handleCheckout = async () => {
    if (!params.tanamanId) {
      setError('Pilih tanaman dari katalog terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const result = await createOrder({
        items: [{ tanaman_id: params.tanamanId, jumlah: qty }],
        alamat_kirim: {
          label: 'Rumah',
          penerima: 'Pembeli PlantLog',
          no_hp: '081234567890',
          alamat_lengkap: 'Jl. Kebun Raya No. 12, Bogor',
        },
        kurir: 'jne',
        layanan: 'REG',
        estimasi_hari: '2-3 hari',
        opsi_packing: packing,
        ongkir: shippingFee,
      });

      router.replace({
        pathname: '/pembayaran/[pesananId]',
        params: {
          pesananId: result.pesanan.id,
          paymentUrl: result.payment_url,
          expiresAt: result.pesanan.expires_at,
          total: String(result.pesanan.total),
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout gagal diproses.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line px-4 py-3">
        <Button title="Kembali" variant="ghost" onPress={() => router.back()} />
        <Text className="font-display text-lg text-ink">Checkout</Text>
        <View className="w-16" />
      </View>

      <ScrollView className="flex-1 p-4" contentContainerClassName="gap-4">
        <Card className="gap-2">
          <Text className="font-mono text-xs uppercase text-muted">Ringkasan Tanaman</Text>
          <View className="flex-row items-center justify-between">
            <Text className="font-display text-base text-ink">
              {params.namaTanaman ?? 'Tanaman Pilihan'} x{qty}
            </Text>
            <Text className="font-bold text-sm text-ink">{rupiah(subtotal)}</Text>
          </View>
        </Card>

        <Card className="gap-3">
          <Text className="font-mono text-xs uppercase text-muted">Opsi Packing</Text>
          {packingOptions.map((opt) => {
            const active = packing === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setPacking(opt.value)}
                className={`rounded border p-3 ${
                  active ? 'border-ink bg-canvas' : 'border-line bg-paper'
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <Text className="font-medium text-sm text-ink">{opt.label}</Text>
                  <Text className="font-mono text-xs text-moss">
                    {opt.fee === 0 ? 'Gratis' : rupiah(opt.fee)}
                  </Text>
                </View>
                <Text className="mt-1 font-body text-xs text-muted">{opt.desc}</Text>
              </Pressable>
            );
          })}
        </Card>

        <Card className="gap-2">
          <Text className="font-mono text-xs uppercase text-muted">Rincian Biaya</Text>
          <View className="flex-row justify-between">
            <Text className="font-body text-sm text-muted">Subtotal</Text>
            <Text className="font-body text-sm text-ink">{rupiah(subtotal)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-sm text-muted">Biaya Packing</Text>
            <Text className="font-body text-sm text-ink">{rupiah(packingFee)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-sm text-muted">Ongkir (JNE REG)</Text>
            <Text className="font-body text-sm text-ink">{rupiah(shippingFee)}</Text>
          </View>
          <View className="mt-2 flex-row justify-between border-t border-line pt-2">
            <Text className="font-bold text-base text-ink">Total (Dihitung Server)</Text>
            <Text className="font-bold text-base text-rust">{rupiah(estimatedTotal)}</Text>
          </View>
        </Card>

        {error ? (
          <View className="rounded border border-rust/40 bg-paper p-3">
            <Text className="font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}

        <Button
          title="Buat Pesanan & Bayar"
          loading={submitting}
          onPress={() => void handleCheckout()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { colors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { createOrder } from '../services/orderService';
import type { PackingOption } from '../types';

const packingOptions: {
  value: PackingOption;
  label: string;
  fee: number;
  desc: string;
  icon: Icon3DName;
}[] = [
  {
    value: 'standar',
    label: 'Packing Standar',
    fee: 0,
    desc: 'Pelindung pot & tisu lembap',
    icon: 'plant',
  },
  {
    value: 'kardus',
    label: 'Kardus Tebal',
    fee: 10000,
    desc: 'Kardus double wall + sekat pot',
    icon: 'box',
  },
  {
    value: 'kayu',
    label: 'Packing Kayu',
    fee: 25000,
    desc: 'Proteksi maksimal tanaman besar',
    icon: 'shield',
  },
];

const courierOptions: {
  kurir: string;
  layanan: string;
  estimasi: string;
  fee: number;
  label: string;
  icon: Icon3DName;
}[] = [
  {
    kurir: 'jne',
    layanan: 'REG',
    estimasi: '2-3 hari',
    fee: 22000,
    label: 'JNE Reguler',
    icon: 'truck',
  },
  {
    kurir: 'sicepat',
    layanan: 'BEST',
    estimasi: '1-2 hari',
    fee: 28000,
    label: 'SiCepat BEST',
    icon: 'flash',
  },
  {
    kurir: 'jnt',
    layanan: 'EZ',
    estimasi: '2-4 hari',
    fee: 20000,
    label: 'J&T Express',
    icon: 'truck',
  },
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
  const [selectedCourierIdx, setSelectedCourierIdx] = useState(0);
  const [label, setLabel] = useState('Rumah');
  const [penerima, setPenerima] = useState('');
  const [noHp, setNoHp] = useState('');
  const [alamatLengkap, setAlamatLengkap] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const qty = Math.max(1, Number(params.jumlah ?? 1) || 1);
  const unitPrice = Number(params.harga ?? 0) || 0;
  const subtotal = unitPrice * qty;
  const courier = courierOptions[selectedCourierIdx] ?? courierOptions[0];
  const shippingFee = courier.fee;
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
    if (!penerima.trim() || !noHp.trim() || !alamatLengkap.trim()) {
      setError('Lengkapi nama penerima, nomor HP, dan alamat pengiriman.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const result = await createOrder({
        items: [{ tanaman_id: params.tanamanId, jumlah: qty }],
        alamat_kirim: {
          label: label.trim() || 'Rumah',
          penerima: penerima.trim(),
          no_hp: noHp.trim(),
          alamat_lengkap: alamatLengkap.trim(),
        },
        kurir: courier.kurir,
        layanan: courier.layanan,
        estimasi_hari: courier.estimasi,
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
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-lg text-ink">Checkout</Text>
        <View className="h-9 w-9 items-center justify-center">
          <Icon3D name="shield" size={26} />
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-3 p-4 pb-8">
        <Card className="gap-3 border-l-4 border-l-rust">
          <View className="flex-row items-center gap-2">
            <Icon3D name="location" size={24} />
            <Text className="font-bold text-sm text-ink">Alamat Pengiriman</Text>
          </View>

          <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
            <Icon3D name="tag" size={18} />
            <TextInput
              value={label}
              onChangeText={setLabel}
              placeholder="Label (Rumah / Kantor)"
              placeholderTextColor={colors.muted}
              className="h-10 flex-1 font-body text-sm text-ink"
            />
          </View>

          <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
            <Icon3D name="person" size={18} />
            <TextInput
              value={penerima}
              onChangeText={setPenerima}
              placeholder="Nama penerima"
              placeholderTextColor={colors.muted}
              className="h-10 flex-1 font-body text-sm text-ink"
            />
          </View>

          <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
            <Icon3D name="phone" size={18} />
            <TextInput
              value={noHp}
              onChangeText={setNoHp}
              keyboardType="phone-pad"
              placeholder="Nomor HP aktif"
              placeholderTextColor={colors.muted}
              className="h-10 flex-1 font-body text-sm text-ink"
            />
          </View>

          <View className="flex-row items-start gap-2 rounded border border-border bg-canvas px-3 py-2">
            <View style={{ marginTop: 4 }}>
              <Icon3D name="home" size={18} />
            </View>
            <TextInput
              value={alamatLengkap}
              onChangeText={setAlamatLengkap}
              multiline
              placeholder="Alamat lengkap, kecamatan, kota, kode pos"
              placeholderTextColor={colors.muted}
              className="min-h-[60px] flex-1 font-body text-sm text-ink"
            />
          </View>
        </Card>

        <Card className="gap-3">
          <View className="flex-row items-center justify-between border-b border-line pb-2">
            <View className="flex-row items-center gap-2">
              <Icon3D name="store" size={22} />
              <Text className="font-bold text-sm text-ink">PlantLog Nursery</Text>
            </View>
            <View className="flex-row items-center gap-1 rounded-full bg-leaf/10 px-2 py-0.5">
              <Icon3D name="check" size={14} />
              <Text className="font-mono text-[10px] text-leaf">Garansi Tiba</Text>
            </View>
          </View>

          <View className="flex-row items-center gap-3">
            <View className="h-14 w-14 items-center justify-center rounded border border-line bg-canvas">
              <Icon3D name="plant" size={44} />
            </View>
            <View className="flex-1 gap-1">
              <Text className="font-display text-base text-ink" numberOfLines={2}>
                {params.namaTanaman ?? 'Tanaman Pilihan'}
              </Text>
              <View className="flex-row items-center justify-between">
                <Text className="font-bold text-sm text-rust">{rupiah(unitPrice)}</Text>
                <View className="rounded bg-canvas px-2 py-0.5">
                  <Text className="font-mono text-xs text-muted">x{qty}</Text>
                </View>
              </View>
            </View>
          </View>
        </Card>

        <Card className="gap-2.5">
          <View className="flex-row items-center gap-2">
            <Icon3D name="truck" size={24} />
            <Text className="font-bold text-sm text-ink">Opsi Pengiriman</Text>
          </View>

          {courierOptions.map((opt, idx) => {
            const active = selectedCourierIdx === idx;
            return (
              <Pressable
                key={`${opt.kurir}-${opt.layanan}`}
                onPress={() => setSelectedCourierIdx(idx)}
                className={`flex-row items-center justify-between rounded border p-3 ${
                  active ? 'border-leaf bg-leaf/5' : 'border-line bg-canvas'
                }`}
              >
                <View className="flex-row items-center gap-2.5">
                  <Icon3D name={opt.icon} size={22} />
                  <View>
                    <Text className="font-medium text-sm text-ink">{opt.label}</Text>
                    <Text className="font-mono text-[11px] text-muted">
                      Estimasi {opt.estimasi}
                    </Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-2">
                  <Text className="font-mono text-xs text-ink">{rupiah(opt.fee)}</Text>
                  {active ? (
                    <Icon3D name="check" size={18} />
                  ) : (
                    <View className="h-[18px] w-[18px] rounded-full border-2 border-border" />
                  )}
                </View>
              </Pressable>
            );
          })}
        </Card>

        <Card className="gap-2.5">
          <View className="flex-row items-center gap-2">
            <Icon3D name="box" size={24} />
            <Text className="font-bold text-sm text-ink">Pelindung Tanaman</Text>
          </View>

          {packingOptions.map((opt) => {
            const active = packing === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setPacking(opt.value)}
                className={`flex-row items-center justify-between rounded border p-3 ${
                  active ? 'border-leaf bg-leaf/5' : 'border-line bg-canvas'
                }`}
              >
                <View className="flex-1 flex-row items-center gap-2.5 pr-2">
                  <Icon3D name={opt.icon} size={22} />
                  <View className="flex-1">
                    <Text className="font-medium text-sm text-ink">{opt.label}</Text>
                    <Text className="font-body text-xs text-muted">{opt.desc}</Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-2">
                  <Text className="font-mono text-xs text-moss">
                    {opt.fee === 0 ? 'Gratis' : rupiah(opt.fee)}
                  </Text>
                  {active ? (
                    <Icon3D name="check" size={18} />
                  ) : (
                    <View className="h-[18px] w-[18px] rounded-full border-2 border-border" />
                  )}
                </View>
              </Pressable>
            );
          })}
        </Card>

        <Card className="gap-2">
          <View className="flex-row items-center gap-2 pb-1">
            <Icon3D name="receipt" size={22} />
            <Text className="font-bold text-sm text-ink">Rincian Pembayaran</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-xs text-muted">Subtotal Produk</Text>
            <Text className="font-body text-xs text-ink">{rupiah(subtotal)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-xs text-muted">
              Ongkos Kirim ({courier.kurir.toUpperCase()} {courier.layanan})
            </Text>
            <Text className="font-body text-xs text-ink">{rupiah(shippingFee)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-xs text-muted">Biaya Packing</Text>
            <Text className="font-body text-xs text-ink">{rupiah(packingFee)}</Text>
          </View>
        </Card>

        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View className="flex-row items-center justify-between border-t border-line bg-paper px-4 py-3">
        <View>
          <Text className="font-body text-[11px] text-muted">Total Pembayaran</Text>
          <Text className="font-bold text-lg text-rust">{rupiah(estimatedTotal)}</Text>
        </View>
        <View className="w-44">
          <Button
            title="Buat Pesanan"
            icon="check"
            loading={submitting}
            onPress={() => void handleCheckout()}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

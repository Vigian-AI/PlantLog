import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Icon3D } from '../../../shared/ui';
import { getStoreProfile, updateStoreProfile } from '../services/storeService';

export function TokoScreen() {
  const router = useRouter();
  const { isTablet, isWideTablet } = useResponsive();

  const [namaToko, setNamaToko] = useState('PlantLog Nursery');
  const [alamatToko, setAlamatToko] = useState('Jl. Cempaka No. 14');
  const [noHp, setNoHp] = useState('0812-3456-7890');
  const [jamBuka, setJamBuka] = useState('08:00 - 17:00 WIB');
  const [rekeningBank, setRekeningBank] = useState('BCA 1234567890 a.n. PlantLog Nursery');
  const [qrisInfo, setQrisInfo] = useState('PlantLog Nursery QRIS');
  const [aktifAmbilSendiri, setAktifAmbilSendiri] = useState(true);
  const [catatanPickup, setCatatanPickup] = useState(
    'Tunjukkan kode pesanan saat mengambil tanaman di kasir.',
  );

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getStoreProfile();
      setNamaToko(data.nama_toko);
      setAlamatToko(data.alamat_toko);
      setNoHp(data.no_hp);
      setJamBuka(data.jam_buka ?? '');
      setRekeningBank(data.rekening_bank ?? '');
      setQrisInfo(data.qris_info ?? '');
      setAktifAmbilSendiri(data.aktif_ambil_sendiri);
      setCatatanPickup(data.catatan_pickup ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat profil toko.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSave = async () => {
    if (!namaToko.trim() || !alamatToko.trim() || !noHp.trim()) {
      setError('Nama toko, alamat toko, dan nomor HP wajib diisi.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await updateStoreProfile({
        nama_toko: namaToko.trim(),
        alamat_toko: alamatToko.trim(),
        no_hp: noHp.trim(),
        jam_buka: jamBuka.trim(),
        rekening_bank: rekeningBank.trim(),
        qris_info: qrisInfo.trim(),
        aktif_ambil_sendiri: aktifAmbilSendiri,
        catatan_pickup: catatanPickup.trim(),
      });
      setMessage('Pengaturan toko berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan toko.');
    } finally {
      setSaving(false);
    }
  };

  const identityCard = (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Icon3D name="store" size={24} />
          <Text className="font-bold text-sm text-ink">Identitas & Lokasi Toko</Text>
        </View>
        <Badge tone="moss">Aktif</Badge>
      </View>

      <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
        <Icon3D name="store" size={18} />
        <TextInput
          value={namaToko}
          onChangeText={setNamaToko}
          placeholder="Nama toko / nursery"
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
          placeholder="Nomor HP / WhatsApp toko"
          placeholderTextColor={colors.muted}
          className="h-10 flex-1 font-body text-sm text-ink"
        />
      </View>

      <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
        <Icon3D name="alarm" size={18} />
        <TextInput
          value={jamBuka}
          onChangeText={setJamBuka}
          placeholder="Jam operasional (mis. 08:00 - 17:00)"
          placeholderTextColor={colors.muted}
          className="h-10 flex-1 font-body text-sm text-ink"
        />
      </View>

      <View className="flex-row items-start gap-2 rounded border border-border bg-canvas px-3 py-2">
        <View style={{ marginTop: 4 }}>
          <Icon3D name="location" size={18} />
        </View>
        <TextInput
          value={alamatToko}
          onChangeText={setAlamatToko}
          multiline
          placeholder="Alamat lengkap toko (titik pengambilan & asal kirim)"
          placeholderTextColor={colors.muted}
          className="min-h-[60px] flex-1 font-body text-sm text-ink"
        />
      </View>
    </Card>
  );

  const pickupCard = (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Icon3D name="truck" size={22} />
          <Text className="font-bold text-sm text-ink">Pengambilan di Toko</Text>
        </View>
        <Switch
          value={aktifAmbilSendiri}
          onValueChange={setAktifAmbilSendiri}
          trackColor={{ false: colors.muted, true: colors.leaf }}
        />
      </View>

      <Text className="font-body text-xs text-muted">
        {aktifAmbilSendiri
          ? 'Opsi Ambil Sendiri (tanpa ongkir) aktif saat mencatat pesanan.'
          : 'Opsi Ambil Sendiri sedang dinonaktifkan.'}
      </Text>

      <TextInput
        value={catatanPickup}
        onChangeText={setCatatanPickup}
        multiline
        placeholder="Instruksi pengambilan pesanan di toko..."
        placeholderTextColor={colors.muted}
        className="min-h-[64px] rounded border border-border bg-canvas p-3 font-body text-sm text-ink"
      />
    </Card>
  );

  const paymentAndActionsCard = (
    <View className="gap-3">
      <Card className="gap-3">
        <View className="flex-row items-center gap-2">
          <Icon3D name="wallet" size={22} />
          <Text className="font-bold text-sm text-ink">Kanal Pembayaran Toko</Text>
        </View>

        <View className="flex-row gap-2">
          {['Tunai', 'TF', 'QRIS'].map((method) => (
            <View
              key={method}
              className="flex-1 items-center rounded border border-leaf/30 bg-leaf/5 py-2"
            >
              <Text className="font-mono text-xs text-moss">{method}</Text>
            </View>
          ))}
        </View>

        <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
          <Icon3D name="bank" size={18} />
          <TextInput
            value={rekeningBank}
            onChangeText={setRekeningBank}
            placeholder="Rekening Transfer Bank (TF)"
            placeholderTextColor={colors.muted}
            className="h-10 flex-1 font-body text-sm text-ink"
          />
        </View>

        <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
          <Icon3D name="qr" size={18} />
          <TextInput
            value={qrisInfo}
            onChangeText={setQrisInfo}
            placeholder="Nama Merchant / Info QRIS"
            placeholderTextColor={colors.muted}
            className="h-10 flex-1 font-body text-sm text-ink"
          />
        </View>

        <Button
          title="Simpan Pengaturan Toko"
          icon="check"
          loading={saving || loading}
          onPress={() => void handleSave()}
        />
      </Card>

      <Card className="gap-2.5">
        <View className="flex-row items-center gap-2">
          <Icon3D name="store" size={22} />
          <Text className="font-bold text-sm text-ink">Manajemen & Keuangan Toko</Text>
        </View>
        {[
          {
            title: 'Dompet Penjualan',
            desc: 'Saldo masuk Tunai, TF, QRIS & catat penarikan',
            icon: 'wallet' as const,
            route: '/toko/dompet' as const,
          },
          {
            title: 'Laporan Penjualan',
            desc: 'Omzet, statistik pengiriman & produk terlaris',
            icon: 'receipt' as const,
            route: '/toko/laporan' as const,
          },
          {
            title: 'Manajemen Produk',
            desc: 'Atur stok pot, ubah harga & kelola katalog',
            icon: 'plant' as const,
            route: '/toko/produk' as const,
          },
        ].map((menu) => (
          <Pressable
            key={menu.route}
            onPress={() => router.push(menu.route)}
            className="flex-row items-center gap-3 rounded border border-line bg-canvas p-3 active:opacity-85"
          >
            <Icon3D name={menu.icon} size={26} />
            <View className="flex-1 gap-0.5">
              <Text className="font-bold text-sm text-ink">{menu.title}</Text>
              <Text className="font-body text-xs text-muted">{menu.desc}</Text>
            </View>
            <Icon3D name="arrowRight" size={18} />
          </Pressable>
        ))}
      </Card>

      <Card className="gap-2.5">
        <View className="flex-row items-center gap-2">
          <Icon3D name="receipt" size={20} />
          <Text className="font-bold text-sm text-ink">Pintasan Operasional</Text>
        </View>
        <Button
          title="Kelola Pesanan Toko"
          icon="receipt"
          variant="secondary"
          onPress={() => router.push('/pesanan')}
        />
        <Button
          title="Buka Jurnal Produk"
          icon="book"
          variant="ghost"
          onPress={() => router.push('/jurnal')}
        />
      </Card>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-lg text-ink">Pengaturan Toko</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadProfile()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={28} />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-6xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
        }
      >
        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}

        {message ? (
          <View className="flex-row items-center gap-2 rounded border border-leaf/40 bg-paper p-3">
            <Icon3D name="check" size={20} />
            <Text className="flex-1 font-body text-xs text-leaf">{message}</Text>
          </View>
        ) : null}

        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View className="flex-1 gap-4">
              {identityCard}
              {pickupCard}
            </View>
            <View style={{ width: isWideTablet ? 400 : 340 }}>{paymentAndActionsCard}</View>
          </View>
        ) : (
          <>
            {identityCard}
            {pickupCard}
            {paymentAndActionsCard}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiUrl } from '../../../core/api/client';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { Badge, Button, Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { useStoreAlamat } from '../../auth/hooks/useAlamat';
import { TokoBottomNav } from '../components/TokoBottomNav';
import { BuyerBottomNav } from '../../tanaman/components/BuyerBottomNav';
import { getMyStoreProfile } from '../services/storeService';
import type { StoreProfile } from '../types';

export function TokoScreen() {
  const router = useRouter();
  const { setAppMode, isAuthenticated, hasStore, session, user, profile } = useAuth();
  const userId = user?.id;
  const accessToken = session?.access_token;
  const { isTablet } = useResponsive();
  const storeAlamatQuery = useStoreAlamat();
  const [store, setStore] = useState<StoreProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    if (!isAuthenticated || !hasStore || !userId || (getApiUrl() && !accessToken)) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const mine = await getMyStoreProfile(accessToken, userId);
      if (mine) {
        setStore(mine);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat profil toko.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, hasStore, isAuthenticated, userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProfile();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadProfile]);

  const handleSwitchToPersonal = async () => {
    await setAppMode('personal');
    router.replace('/');
  };

  if (!hasStore) {
    return (
      <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
        <View className="mx-auto w-full max-w-xl flex-1 items-center justify-center gap-4 p-6">
          <Icon3D name="store" size={56} />
          <Text className="text-center font-display text-2xl text-ink dark:text-ink-dark">
            Anda Belum Membuka Toko
          </Text>
          <Text className="text-center font-body text-sm text-moss dark:text-moss-dark">
            Aktifkan toko gratis untuk mulai menjual tanaman Anda sambil tetap bisa berbelanja dari toko lain.
          </Text>
          <Button
            title="Buka Toko Sekarang"
            icon="store"
            onPress={() => router.replace('/toko/buka')}
          />
          <Button
            title="Kembali ke Katalog"
            variant="ghost"
            onPress={() => router.replace('/')}
          />
        </View>
        <BuyerBottomNav active="toko" />
      </SafeAreaView>
    );
  }

  const operationalMenus: {
    title: string;
    desc: string;
    icon: Icon3DName;
    route: string;
  }[] = [
    {
      title: 'Pesanan Masuk',
      desc: 'Konfirmasi bayar, proses & input resi',
      icon: 'receipt',
      route: '/toko/pesanan',
    },
    {
      title: 'Produk Saya',
      desc: 'Kelola stok pot, harga & foto katalog',
      icon: 'plant',
      route: '/toko/produk',
    },
    {
      title: 'Tambah Produk',
      desc: 'Unggah spesimen baru ke etalase toko',
      icon: 'camera',
      route: '/tanaman/tambah',
    },
    {
      title: 'Jurnal Kebun',
      desc: 'Catat perkembangan & perawatan tanaman',
      icon: 'book',
      route: '/jurnal',
    },
    {
      title: 'Dompet Penjualan',
      desc: 'Saldo masuk Tunai, TF, QRIS & penarikan',
      icon: 'wallet',
      route: '/toko/dompet',
    },
    {
      title: 'Laporan Penjualan',
      desc: 'Omzet, statistik pengiriman & terlaris',
      icon: 'star',
      route: '/toko/laporan',
    },
    {
      title: 'Chat Pembeli',
      desc: 'Balas pertanyaan stok & pengiriman pembeli',
      icon: 'chat',
      route: '/chat',
    },
  ];

  const settingMenus: {
    title: string;
    desc: string;
    icon: Icon3DName;
    route: string;
  }[] = [
    {
      title: 'Identitas Toko',
      desc: 'Nama toko, nomor HP, & jam operasional',
      icon: 'store',
      route: '/toko/identitas',
    },
    {
      title: 'Alamat Asal Pengiriman',
      desc: 'Titik asal untuk hitung ongkir kurir',
      icon: 'location',
      route: '/profile/toko',
    },
    {
      title: 'Pengaturan Pengiriman',
      desc: 'Pilih kurir aktif, opsi packing & estimasi',
      icon: 'truck',
      route: '/toko/pengiriman',
    },
    {
      title: 'Opsi Ambil Sendiri',
      desc: 'Aktifkan pickup di kebun & catatan kasir',
      icon: 'box',
      route: '/toko/pengambilan',
    },
  ];

  const formattedStoreAlamat = storeAlamatQuery.data
    ? [
        storeAlamatQuery.data.alamat_lengkap,
        storeAlamatQuery.data.kota,
        storeAlamatQuery.data.provinsi,
        storeAlamatQuery.data.kode_pos,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  const heroCard = (
    <View className="relative overflow-hidden rounded-3xl border border-ink/10 bg-ink p-5 shadow-sm dark:border-border-dark dark:bg-paper-dark">
      <View pointerEvents="none" className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-leaf/25" />
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 flex-row items-center gap-3.5">
          <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-paper/15">
            {store?.foto_toko ? (
              <Image
                source={{ uri: store.foto_toko }}
                style={{ width: 56, height: 56 }}
                resizeMode="cover"
              />
            ) : (
              <Icon3D name="store" size={32} />
            )}
          </View>
          <View className="flex-1 gap-0.5">
            <Badge tone="moss">MODE TOKO AKTIF</Badge>
            <Text numberOfLines={1} className="font-display text-[22px] text-paper">
              {store?.nama_toko || (loading ? 'Memuat toko...' : profile?.nama ? `Toko ${profile.nama}` : 'Toko Saya')}
            </Text>
            <Text numberOfLines={1} className="font-body text-[13px] text-paper/75">
              {formattedStoreAlamat ||
                store?.alamat_toko ||
                (loading || storeAlamatQuery.isLoading
                  ? 'Mengambil data toko...'
                  : 'Alamat kebun belum diatur')}
            </Text>
          </View>
        </View>
      </View>

      <View className="mt-4 flex-row gap-2.5 border-t border-paper/15 pt-4">
        <Pressable
          onPress={() => void handleSwitchToPersonal()}
          className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-paper px-3 py-3 active:opacity-85 dark:bg-canvas-dark"
        >
          <Icon3D name="person" size={18} />
          <Text className="font-bold text-[13px] text-ink dark:text-ink-dark">Mode Personal (Belanja)</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/toko/produk')}
          className="flex-row items-center justify-center gap-1.5 rounded-xl border border-paper/25 bg-paper/10 px-4 py-3 active:opacity-85"
        >
          <Icon3D name="plant" size={18} />
          <Text className="font-bold text-[13px] text-paper">Produk</Text>
        </Pressable>
      </View>
    </View>
  );

  const operationalCard = (
    <Card className="gap-3 rounded-2xl">
      <Text className="font-display text-[19px] text-ink dark:text-ink-dark">
        Operasional Toko
      </Text>
      <View className={isTablet ? 'flex-row flex-wrap gap-3' : 'gap-2.5'}>
        {operationalMenus.map((menu) => (
          <Pressable
            key={menu.route}
            onPress={() => router.push(menu.route as never)}
            style={isTablet ? { width: '48%' } : undefined}
            className="flex-row items-center gap-3 rounded-xl border border-line bg-canvas p-3.5 active:opacity-85 dark:border-line-dark dark:bg-canvas-dark"
          >
            <Icon3D name={menu.icon} size={28} />
            <View className="flex-1 gap-0.5">
              <Text className="font-bold text-[15px] text-ink dark:text-ink-dark">{menu.title}</Text>
              <Text className="font-body text-[13px] text-muted dark:text-muted-dark">{menu.desc}</Text>
            </View>
            <Icon3D name="arrowRight" size={18} />
          </Pressable>
        ))}
      </View>
    </Card>
  );

  const settingsCard = (
    <Card className="gap-2.5 rounded-2xl">
      <Text className="font-display text-[19px] text-ink dark:text-ink-dark">
        Pengaturan Toko
      </Text>
      {settingMenus.map((menu) => (
        <Pressable
          key={menu.route}
          onPress={() => router.push(menu.route as never)}
          className="flex-row items-center gap-3 rounded-xl border border-line bg-canvas p-3.5 active:opacity-85 dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name={menu.icon} size={26} />
          <View className="flex-1 gap-0.5">
            <Text className="font-bold text-[15px] text-ink dark:text-ink-dark">{menu.title}</Text>
            <Text className="font-body text-[13px] text-muted dark:text-muted-dark">{menu.desc}</Text>
          </View>
          <Icon3D name="arrowRight" size={18} />
        </Pressable>
      ))}
    </Card>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
      <View className="mx-auto w-full max-w-6xl flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke Mode Personal"
          onPress={() => void handleSwitchToPersonal()}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name="back" size={24} />
        </Pressable>
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Toko Saya</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadProfile()}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name="refresh" size={22} />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-6xl gap-5 p-6 pb-10' : 'gap-4 p-4 pb-8'
        }
      >
        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">{error}</Text>
          </View>
        ) : null}

        {heroCard}

        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View className="flex-[1.3]">{operationalCard}</View>
            <View className="flex-1">{settingsCard}</View>
          </View>
        ) : (
          <>
            {operationalCard}
            {settingsCard}
          </>
        )}
      </ScrollView>
      <TokoBottomNav active="beranda" />
    </SafeAreaView>
  );
}

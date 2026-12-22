import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { notifyOrderStatusUpdate } from '../../../shared/lib/notifications';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { PaymentCountdown } from '../../pembayaran';
import {
  getOrderPlantReview,
  submitPlantReview,
  type PlantReview,
} from '../../tanaman/services/reviewService';
import { getPublicStoreProfile } from '../../toko/services/storeService';
import type { StoreProfile } from '../../toko/types';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { OrderTrackingMap } from '../components/OrderTrackingMap';
import { ProductThumb } from '../components/ProductThumb';
import { ShippingLabelModal } from '../components/ShippingLabelModal';
import {
  cancelOrder,
  completeOrder,
  confirmOrderPayment,
  getOrderDetail,
  inputOrderResi,
  listOrderClaims,
  processOrder,
  submitWarrantyClaim,
  trackOrder,
  updateWarrantyClaimStatus,
} from '../services/orderService';
import type { Order, OrderStatus, OrderTracking, WarrantyClaim } from '../types';

const stepperSteps: {
  key: string;
  label: string;
  icon: Icon3DName;
}[] = [
  { key: 'bayar', label: 'Bayar', icon: 'wallet' },
  { key: 'kemas', label: 'Dikemas', icon: 'box' },
  { key: 'kirim', label: 'Dikirim', icon: 'truck' },
  { key: 'selesai', label: 'Selesai', icon: 'check' },
];

function stepProgressIndex(status: OrderStatus): number {
  switch (status) {
    case 'menunggu_bayar':
      return 0;
    case 'dibayar':
    case 'diproses':
      return 1;
    case 'dikirim':
      return 2;
    case 'selesai':
      return 3;
    default:
      return -1;
  }
}

const statusHeadline: Record<
  OrderStatus,
  { title: string; subtitle: string; icon3d: Icon3DName }
> = {
  menunggu_bayar: {
    title: 'Menunggu Pembayaran',
    subtitle: 'Selesaikan pembayaran sebelum batas waktu berakhir.',
    icon3d: 'wallet',
  },
  dibayar: {
    title: 'Pembayaran Diterima',
    subtitle: 'Menunggu penjual menyiapkan tanaman untuk dikirim.',
    icon3d: 'wallet',
  },
  diproses: {
    title: 'Pesanan Sedang Dikemas',
    subtitle: 'Tanaman sedang disiapkan dengan pelindung pengiriman.',
    icon3d: 'box',
  },
  dikirim: {
    title: 'Pesanan Dalam Perjalanan',
    subtitle: 'Pantau resi atau konfirmasi jika tanaman sudah tiba.',
    icon3d: 'truck',
  },
  selesai: {
    title: 'Pesanan Selesai',
    subtitle: 'Terima kasih telah merawat tanaman bersama PlantLog.',
    icon3d: 'shield',
  },
  dibatalkan: {
    title: 'Pesanan Dibatalkan',
    subtitle: 'Pesanan dibatalkan dan stok tanaman telah dikembalikan.',
    icon3d: 'box',
  },
  kedaluwarsa: {
    title: 'Pembayaran Kedaluwarsa',
    subtitle: 'Batas waktu pembayaran telah habis.',
    icon3d: 'alarm',
  },
};

export function OrderDetailScreen() {
  const router = useRouter();
  const { colors } = useThemeColors();
  const { user, session } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = id ?? '';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [noResi, setNoResi] = useState('');
  const [tracking, setTracking] = useState<OrderTracking | null>(null);
  const [message, setMessage] = useState('');
  const [showPrintLabel, setShowPrintLabel] = useState(false);
  const [storeProfile, setStoreProfile] = useState<StoreProfile | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewPhoto, setReviewPhoto] = useState<string | null>(null);
  const [submittedReview, setSubmittedReview] = useState<PlantReview | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [claimNote, setClaimNote] = useState('');
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimActionId, setClaimActionId] = useState<string | null>(null);

  const isSellerOfOrder = Boolean(user?.id && order?.penjual_id && user.id === order.penjual_id);
  const token = session?.access_token;

  const loadOrder = useCallback(async () => {
    if (!orderId) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [data, claimRows] = await Promise.all([
        getOrderDetail(orderId, token),
        listOrderClaims(orderId),
      ]);
      setOrder(data);
      setClaims(claimRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail pesanan.');
    } finally {
      setLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    if (!orderId) {
      return;
    }
    let active = true;
    getOrderDetail(orderId, token)
      .then((data) => {
        if (active) {
          setOrder(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat detail pesanan.');
        }
      });
    return () => {
      active = false;
    };
  }, [orderId, token]);

  useFocusEffect(
    useCallback(() => {
      void loadOrder();
    }, [loadOrder]),
  );

  useEffect(() => {
    if (
      !orderId ||
      !order ||
      order.status === 'selesai' ||
      order.status === 'dibatalkan' ||
      order.status === 'kedaluwarsa'
    ) {
      return;
    }
    const timer = setInterval(() => {
      void getOrderDetail(orderId, token)
        .then((data) => setOrder(data))
        .catch(() => undefined);
    }, 15_000);
    return () => clearInterval(timer);
  }, [order, orderId, token]);

  useEffect(() => {
    let active = true;
    const sellerId = order?.penjual_id;
    if (!sellerId) {
      return () => {
        active = false;
      };
    }
    getPublicStoreProfile(sellerId)
      .then((data) => {
        if (active) setStoreProfile(data);
      })
      .catch(() => {
        if (active) setStoreProfile(null);
      });
    return () => {
      active = false;
    };
  }, [order?.penjual_id]);

  useEffect(() => {
    let active = true;
    const firstPlantId = order?.items?.[0]?.tanaman_id;
    if (!order || order.status !== 'selesai' || isSellerOfOrder || !firstPlantId || !user?.id) {
      return () => {
        active = false;
      };
    }
    getOrderPlantReview({
      pesananId: order.id,
      tanamanId: firstPlantId,
      pembeliId: user.id,
    })
      .then((existing) => {
        if (active && existing) {
          setSubmittedReview(existing);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isSellerOfOrder, order, user?.id]);

  const pickReviewPhoto = async (source: 'camera' | 'gallery') => {
    setError('');
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(
          source === 'camera'
            ? 'Izin kamera diperlukan untuk mengambil foto ulasan.'
            : 'Izin galeri diperlukan untuk memilih foto ulasan.',
        );
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: 0.7,
              base64: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.7,
              base64: true,
            });
      if (result.canceled || !result.assets?.[0]) {
        return;
      }
      const asset = result.assets[0];
      const dataUrl = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
      setReviewPhoto(dataUrl);
    } catch {
      setError('Gagal memilih foto ulasan.');
    }
  };

  const generateAutoResi = (target: Order) => {
    const courierCode = (target.kurir || 'EXP').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    const suffix = target.kode.replace(/[^A-Z0-9]/gi, '').slice(-6).toUpperCase();
    return `PL-${courierCode}-${suffix}`;
  };

  const handlePrintLabel = () => {
    setShowPrintLabel(true);
  };

  const handleTrackOrder = async () => {
    if (!order) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await trackOrder(order.id);
      setTracking(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal melacak pengiriman.');
    } finally {
      setLoading(false);
    }
  };

  const runAction = async (fn: () => Promise<unknown>, successText: string) => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage(successText);
      if (order?.kode) {
        void notifyOrderStatusUpdate(order.kode, successText);
      }
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aksi gagal dijalankan.');
    } finally {
      setLoading(false);
    }
  };

  const hero = order ? statusHeadline[order.status] : null;
  const activeStep = order ? stepProgressIndex(order.status) : -1;

  const warrantyClaimCard =
    order && order.status === 'selesai' ? (
      <Card className="gap-2.5">
        <View className="flex-row items-center gap-2">
          <Icon3D name="shield" size={20} />
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">
            {isSellerOfOrder ? 'Klaim Garansi Masuk' : 'Klaim Garansi Tanaman'}
          </Text>
        </View>
        {claims.length > 0 ? (
          <View className="gap-2">
            {claims.map((claim) => (
              <View
                key={claim.id}
                className="gap-1.5 rounded-xl border border-line bg-canvas p-3 dark:border-line-dark dark:bg-canvas-dark"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="font-mono text-[10px] uppercase text-rust dark:text-rust-dark">
                    Status: {claim.status}
                  </Text>
                </View>
                <Text className="font-body text-xs text-ink dark:text-ink-dark">
                  {claim.catatan}
                </Text>
                {isSellerOfOrder && claim.status === 'diajukan' ? (
                  <View className="mt-1 flex-row gap-2">
                    <View className="flex-1">
                      <Button
                        title="Setujui"
                        size="sm"
                        loading={claimActionId === `${claim.id}:disetujui`}
                        disabled={claimActionId !== null}
                        onPress={() => {
                          setError('');
                          setMessage('');
                          setClaimActionId(`${claim.id}:disetujui`);
                          void updateWarrantyClaimStatus(claim.id, 'disetujui')
                            .then(() => {
                              setMessage('Klaim garansi disetujui.');
                              return loadOrder();
                            })
                            .catch((err) => {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : 'Gagal memperbarui status klaim garansi.',
                              );
                            })
                            .finally(() => setClaimActionId(null));
                        }}
                      />
                    </View>
                    <View className="flex-1">
                      <Button
                        title="Tolak"
                        size="sm"
                        variant="danger"
                        loading={claimActionId === `${claim.id}:ditolak`}
                        disabled={claimActionId !== null}
                        onPress={() => {
                          setError('');
                          setMessage('');
                          setClaimActionId(`${claim.id}:ditolak`);
                          void updateWarrantyClaimStatus(claim.id, 'ditolak')
                            .then(() => {
                              setMessage('Klaim garansi ditolak.');
                              return loadOrder();
                            })
                            .catch((err) => {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : 'Gagal memperbarui status klaim garansi.',
                              );
                            })
                            .finally(() => setClaimActionId(null));
                        }}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        ) : isSellerOfOrder ? (
          <Text className="font-body text-xs text-muted dark:text-muted-dark">
            Tidak ada pengajuan klaim garansi pada pesanan ini.
          </Text>
        ) : (
          <>
            <TextInput
              value={claimNote}
              onChangeText={setClaimNote}
              multiline
              placeholder="Jelaskan kondisi tanaman jika rusak/layu saat tiba..."
              placeholderTextColor={colors.muted}
              className="min-h-[64px] rounded border border-border bg-canvas p-2.5 font-body text-xs text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
            />
            <Button
              title="Ajukan Klaim Garansi"
              icon="shield"
              size="sm"
              variant="secondary"
              loading={claimSubmitting}
              onPress={() => {
                if (!claimNote.trim()) {
                  setError('Tuliskan alasan klaim garansi terlebih dahulu.');
                  return;
                }
                setError('');
                setMessage('');
                setClaimSubmitting(true);
                void submitWarrantyClaim(
                  order.id,
                  {
                    catatan: claimNote.trim(),
                    foto_bukti: order.items?.[0]?.foto_tanaman || 'klaim-bukti',
                  },
                  token,
                )
                  .then(() => {
                    setClaimNote('');
                    setMessage('Klaim garansi berhasil dikirim ke penjual.');
                    return loadOrder();
                  })
                  .catch((err) => {
                    setError(
                      err instanceof Error ? err.message : 'Gagal mengirim klaim garansi.',
                    );
                  })
                  .finally(() => setClaimSubmitting(false));
              }}
            />
          </>
        )}
      </Card>
    ) : null;

  const reviewCard =
    order && order.status === 'selesai' && !isSellerOfOrder && order.items?.[0]?.tanaman_id ? (
      <Card className="gap-2.5">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Icon3D name="star" size={20} />
            <Text className="font-bold text-sm text-ink dark:text-ink-dark">
              {submittedReview ? 'Ulasan Anda' : 'Beri Ulasan Produk'}
            </Text>
          </View>
          {submittedReview ? <Badge tone="moss">Sudah Diulas</Badge> : null}
        </View>
        {submittedReview ? (
          <View className="gap-2 rounded-xl border border-line bg-canvas p-3 dark:border-line-dark dark:bg-canvas-dark">
            <Text className="font-mono text-sm font-bold text-rust dark:text-rust-dark">
              {'★'.repeat(submittedReview.rating)}
              {'☆'.repeat(5 - submittedReview.rating)}
            </Text>
            {submittedReview.komentar ? (
              <Text className="font-body text-xs text-ink dark:text-ink-dark">
                {submittedReview.komentar}
              </Text>
            ) : null}
            {submittedReview.foto_url ? (
              <Image
                source={{ uri: submittedReview.foto_url }}
                className="h-28 w-28 rounded-lg border border-border"
                resizeMode="cover"
              />
            ) : null}
            <Text className="font-body text-[11px] text-leaf dark:text-leaf-dark">
              Terima kasih! Ulasan untuk pesanan ini sudah tersimpan.
            </Text>
          </View>
        ) : (
          <>
            <View className="flex-row gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable
                  key={star}
                  onPress={() => setReviewRating(star)}
                  className={`h-9 w-9 items-center justify-center rounded-lg border ${
                    star <= reviewRating
                      ? 'border-rust bg-rust/15 dark:border-rust-dark'
                      : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                  }`}
                >
                  <Text className="font-bold text-sm text-rust dark:text-rust-dark">★</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              multiline
              placeholder="Bagikan kondisi tanaman saat tiba..."
              placeholderTextColor={colors.muted}
              className="min-h-[68px] rounded border border-border bg-canvas p-2.5 font-body text-xs text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
            />
            <View className="gap-2">
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => void pickReviewPhoto('camera')}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas py-2 dark:border-border-dark dark:bg-canvas-dark"
                >
                  <Icon3D name="camera" size={16} />
                  <Text className="font-mono text-[11px] text-ink dark:text-ink-dark">Kamera</Text>
                </Pressable>
                <Pressable
                  onPress={() => void pickReviewPhoto('gallery')}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas py-2 dark:border-border-dark dark:bg-canvas-dark"
                >
                  <Icon3D name="gallery" size={16} />
                  <Text className="font-mono text-[11px] text-ink dark:text-ink-dark">
                    Pilih Foto
                  </Text>
                </Pressable>
              </View>
              {reviewPhoto ? (
                <View className="flex-row items-center gap-3 rounded-lg border border-line bg-canvas p-2 dark:border-line-dark dark:bg-canvas-dark">
                  <Image
                    source={{ uri: reviewPhoto }}
                    className="h-16 w-16 rounded-md"
                    resizeMode="cover"
                  />
                  <Text className="flex-1 font-body text-[11px] text-muted dark:text-muted-dark">
                    Foto ulasan siap dikirim
                  </Text>
                  <Pressable
                    onPress={() => setReviewPhoto(null)}
                    className="rounded border border-rust/40 px-2.5 py-1"
                  >
                    <Text className="font-mono text-[10px] text-rust">Hapus</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
            <Button
              title="Kirim Ulasan"
              icon="check"
              size="sm"
              loading={reviewSubmitting}
              onPress={() => {
                const firstPlantId = order.items?.[0]?.tanaman_id;
                if (!firstPlantId || !user?.id) return;
                setError('');
                setMessage('');
                setReviewSubmitting(true);
                void submitPlantReview({
                  pesananId: order.id,
                  tanamanId: firstPlantId,
                  pembeliId: user.id,
                  penjualId: order.penjual_id,
                  rating: reviewRating,
                  komentar: reviewComment,
                  fotoUrl: reviewPhoto,
                })
                  .then((saved) => {
                    setSubmittedReview(saved);
                    setMessage('Ulasan produk berhasil disimpan.');
                  })
                  .catch((err) => {
                    setError(err instanceof Error ? err.message : 'Gagal mengirim ulasan produk.');
                  })
                  .finally(() => setReviewSubmitting(false));
              }}
            />
          </>
        )}
      </Card>
    ) : null;

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/pesanan')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-lg text-ink">Rincian Pesanan</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadOrder()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={30} />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-5xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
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

        {order && hero ? (
          <View className={isTablet ? 'flex-row items-start gap-5' : 'gap-3'}>
            <View className={isTablet ? 'flex-1 gap-4' : 'gap-3'}>
            <Card className="gap-3">
              <View className="flex-row items-center gap-3">
                <View className="h-12 w-12 items-center justify-center rounded-full bg-canvas">
                  <Icon3D name={hero.icon3d} size={36} />
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-base text-ink">{hero.title}</Text>
                  <Text className="font-body text-xs text-muted">{hero.subtitle}</Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between gap-2 border-t border-line pt-2">
                <Text
                  className="min-w-0 flex-1 font-mono text-xs text-muted"
                  numberOfLines={1}
                  ellipsizeMode="middle"
                >
                  {order.kode}
                </Text>
                <View className="shrink-0">
                  <OrderStatusBadge status={order.status} />
                </View>
              </View>

              {order.status === 'menunggu_bayar' ? (
                <PaymentCountdown expiresAt={order.expires_at} />
              ) : null}
            </Card>

            {activeStep >= 0 ? (
              <Card className="gap-2">
                <View className="flex-row items-center justify-between">
                  {stepperSteps.map((step, idx) => {
                    const reached = idx <= activeStep;
                    return (
                      <View key={step.key} className="flex-1 items-center gap-1">
                        <View
                          className={`h-9 w-9 items-center justify-center rounded-full border ${
                            reached
                              ? 'border-leaf bg-leaf/15'
                              : 'border-border bg-canvas opacity-45'
                          }`}
                        >
                          <Icon3D name={step.icon} size={20} />
                        </View>
                        <Text
                          className={`font-mono text-[10px] ${
                            reached ? 'text-ink' : 'text-muted'
                          }`}
                        >
                          {step.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </Card>
            ) : null}

            <Card className="gap-2.5">
              <View className="flex-row items-center gap-2">
                <Icon3D
                  name={order.kurir === 'ambil_sendiri' ? 'person' : 'location'}
                  size={22}
                />
                <Text className="font-bold text-sm text-ink">
                  {order.kurir === 'ambil_sendiri' ? 'Data Pembeli' : 'Info Pengiriman'}
                </Text>
              </View>
              <View className="pl-6 gap-0.5">
                <Text className="font-medium text-sm text-ink">
                  {order.alamat_kirim.penerima} ({order.alamat_kirim.no_hp})
                </Text>
                <Text className="font-body text-xs text-muted">
                  {order.alamat_kirim.alamat_lengkap}
                </Text>
              </View>

              {order.kurir || order.no_resi ? (
                <View className="mt-1 flex-row items-center justify-between border-t border-line pt-2.5">
                  <View className="flex-row items-center gap-2">
                    <Icon3D
                      name={order.kurir === 'ambil_sendiri' ? 'store' : 'truck'}
                      size={20}
                    />
                    <Text className="font-mono text-xs text-moss">
                      {order.kurir === 'ambil_sendiri'
                        ? 'Ambil Sendiri (Tanpa Ongkir)'
                        : `${order.kurir?.toUpperCase()} ${order.layanan ?? ''}`}
                      {order.no_resi ? ` · ${order.no_resi}` : ''}
                    </Text>
                  </View>
                  {order.no_resi ? (
                    <Pressable
                      onPress={() => void handleTrackOrder()}
                      className="flex-row items-center gap-1 rounded border border-border bg-canvas px-2.5 py-1"
                    >
                      <Icon3D name="location" size={15} />
                      <Text className="font-medium text-xs text-ink">Lacak</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </Card>

            {order.kurir !== 'ambil_sendiri' && order.status === 'dikirim' ? (
              <OrderTrackingMap
                status={order.status}
                kurir={order.kurir}
                noResi={order.no_resi}
                origin={{
                  label: storeProfile?.nama_toko || order.nama_toko || 'Toko Penjual',
                  address: storeProfile?.alamat_toko,
                }}
                destination={{
                  label: order.alamat_kirim.penerima || 'Pembeli',
                  address: order.alamat_kirim.alamat_lengkap,
                  latitude: order.alamat_kirim.latitude,
                  longitude: order.alamat_kirim.longitude,
                }}
              />
            ) : null}

            {order.no_resi ? (
              <Card className="gap-2.5">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <Icon3D name="receipt" size={20} />
                    <Text className="font-bold text-sm text-ink dark:text-ink-dark">
                      Resi Pengiriman Otomatis
                    </Text>
                  </View>
                  <Text className="font-mono text-xs text-leaf dark:text-leaf-dark">
                    {order.no_resi}
                  </Text>
                </View>

                <Button
                  title="Cetak / Bagikan Label Resi"
                  icon="receipt"
                  variant="secondary"
                  onPress={handlePrintLabel}
                />
              </Card>
            ) : null}

            {tracking ? (
              <Card className="gap-2">
                <View className="flex-row items-center gap-2">
                  <Icon3D name="truck" size={20} />
                  <Text className="font-bold text-sm text-ink">
                    Riwayat Pengiriman ({tracking.status ?? 'Dalam Perjalanan'})
                  </Text>
                </View>
                {(tracking.riwayat ?? []).length === 0 ? (
                  <Text className="font-body text-xs text-muted">
                    Belum ada pembaruan status dari kurir.
                  </Text>
                ) : (
                  (tracking.riwayat ?? []).map((ev, idx) => (
                    <View key={`${ev.waktu}-${idx}`} className="border-l-2 border-moss py-1 pl-3">
                      <Text className="font-mono text-[11px] text-muted">{ev.waktu}</Text>
                      <Text className="font-body text-xs text-ink">{ev.keterangan}</Text>
                    </View>
                  ))
                )}
              </Card>
            ) : null}

            {!isTablet ? (
            <Card className="gap-2.5">
              <View className="flex-row items-center gap-2 border-b border-line pb-2">
                <Icon3D name="store" size={20} />
                <Text className="font-bold text-sm text-ink">{order.nama_toko || 'Toko Penjual'}</Text>
              </View>

              {(order.items ?? []).map((item, idx) => (
                <View key={item.id ?? idx} className="flex-row items-center gap-3 py-1">
                  <ProductThumb
                    fotoTanaman={item.foto_tanaman}
                    tanamanId={item.tanaman_id}
                    namaTanaman={item.nama_tanaman}
                    width={42}
                  />
                  <View className="flex-1">
                    <Text className="font-medium text-sm text-ink">{item.nama_tanaman}</Text>
                    <Text className="font-mono text-[11px] text-muted">x{item.jumlah}</Text>
                  </View>
                  <Text className="font-body text-sm text-ink">
                    {rupiah(item.harga * item.jumlah)}
                  </Text>
                </View>
              ))}

              <View className="gap-1.5 border-t border-line pt-2.5">
                <View className="flex-row justify-between">
                  <Text className="font-body text-xs text-muted">Subtotal</Text>
                  <Text className="font-body text-xs text-ink">{rupiah(order.subtotal)}</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="font-body text-xs text-muted">Biaya Packing</Text>
                  <Text className="font-body text-xs text-ink">{rupiah(order.biaya_packing)}</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="font-body text-xs text-muted">Ongkir</Text>
                  <Text
                    className={`font-body text-xs ${order.ongkir === 0 ? 'text-moss' : 'text-ink'}`}
                  >
                    {order.ongkir === 0 ? 'Gratis' : rupiah(order.ongkir)}
                  </Text>
                </View>
                {(order.fee_platform ?? 0) > 0 ? (
                  <View className="flex-row justify-between">
                    <Text className="font-body text-xs text-muted">Biaya Layanan PlantLog (5%)</Text>
                    <Text className="font-body text-xs text-ink">
                      {rupiah(order.fee_platform ?? 0)}
                    </Text>
                  </View>
                ) : null}
                <View className="mt-1 flex-row justify-between border-t border-line pt-2">
                  <Text className="font-bold text-sm text-ink">Total Pesanan</Text>
                  <Text className="font-bold text-base text-rust">{rupiah(order.total)}</Text>
                </View>
              </View>
            </Card>
            ) : null}

            {isSellerOfOrder && order.status === 'dibayar' ? (
              <Card className="gap-2">
                <View className="flex-row items-center gap-2">
                  <Icon3D name="store" size={20} />
                  <Text className="font-bold text-sm text-ink dark:text-ink-dark">Aksi Penjual</Text>
                </View>
                <Button
                  title="Proses Pesanan"
                  icon="box"
                  loading={loading}
                  onPress={() =>
                    void runAction(() => processOrder(order.id, token), 'Pesanan ditandai diproses.')
                  }
                />
              </Card>
            ) : null}

            {isSellerOfOrder && (order.status === 'diproses' || order.status === 'dibayar') ? (
              order.kurir === 'ambil_sendiri' ? (
                <Card className="gap-3">
                  <View className="flex-row items-center gap-2">
                    <Icon3D name="store" size={20} />
                    <Text className="font-bold text-sm text-ink dark:text-ink-dark">Pengambilan di Toko</Text>
                  </View>
                  <Button
                    title="Serahkan ke Pembeli & Selesaikan"
                    icon="check"
                    loading={loading}
                    onPress={() =>
                      void runAction(
                        () => completeOrder(order.id, token),
                        'Pesanan telah diserahkan dan ditandai selesai.',
                      )
                    }
                  />
                </Card>
              ) : (
                <Card className="gap-3">
                  <View className="flex-row items-center gap-2">
                    <Icon3D name="receipt" size={20} />
                    <Text className="font-bold text-sm text-ink dark:text-ink-dark">
                      Resi Otomatis (Penjual)
                    </Text>
                  </View>
                  <TextInput
                    value={noResi}
                    onChangeText={setNoResi}
                    placeholder={`Otomatis: ${generateAutoResi(order)}`}
                    placeholderTextColor={colors.muted}
                    className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
                  />
                  <Button
                    title="Terbitkan & Cetak Resi Otomatis"
                    icon="send"
                    loading={loading}
                    onPress={() => {
                      const finalResi = noResi.trim() || generateAutoResi(order);
                      setNoResi(finalResi);
                      setShowPrintLabel(true);
                      void runAction(
                        () => inputOrderResi(order.id, finalResi, token),
                        `Resi ${finalResi} diterbitkan, status pesanan menjadi dikirim.`,
                      );
                    }}
                  />
                </Card>
              )
            ) : null}

            {!isTablet ? warrantyClaimCard : null}
            {!isTablet ? reviewCard : null}
            </View>

            {isTablet ? (
              <View className="gap-4" style={{ width: isWideTablet ? 380 : 320 }}>
                <Card className="gap-2.5">
                  <View className="flex-row items-center gap-2 border-b border-line pb-2">
                    <Icon3D name="store" size={20} />
                    <Text className="font-bold text-sm text-ink">{order.nama_toko || 'Toko Penjual'}</Text>
                  </View>

                  {(order.items ?? []).map((item, idx) => (
                    <View key={item.id ?? idx} className="flex-row items-center gap-3 py-1">
                      <ProductThumb
                        fotoTanaman={item.foto_tanaman}
                        tanamanId={item.tanaman_id}
                        namaTanaman={item.nama_tanaman}
                        width={42}
                      />
                      <View className="flex-1">
                        <Text className="font-medium text-sm text-ink">{item.nama_tanaman}</Text>
                        <Text className="font-mono text-[11px] text-muted">x{item.jumlah}</Text>
                      </View>
                      <Text className="font-body text-sm text-ink">
                        {rupiah(item.harga * item.jumlah)}
                      </Text>
                    </View>
                  ))}

                  <View className="gap-1.5 border-t border-line pt-2.5">
                    <View className="flex-row justify-between">
                      <Text className="font-body text-xs text-muted">Subtotal</Text>
                      <Text className="font-body text-xs text-ink">{rupiah(order.subtotal)}</Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="font-body text-xs text-muted">Biaya Packing</Text>
                      <Text className="font-body text-xs text-ink">
                        {rupiah(order.biaya_packing)}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="font-body text-xs text-muted">Ongkir</Text>
                      <Text
                        className={`font-body text-xs ${order.ongkir === 0 ? 'text-moss' : 'text-ink'}`}
                      >
                        {order.ongkir === 0 ? 'Gratis' : rupiah(order.ongkir)}
                      </Text>
                    </View>
                    {(order.fee_platform ?? 0) > 0 ? (
                      <View className="flex-row justify-between">
                        <Text className="font-body text-xs text-muted">Biaya Layanan PlantLog (5%)</Text>
                        <Text className="font-body text-xs text-ink">
                          {rupiah(order.fee_platform ?? 0)}
                        </Text>
                      </View>
                    ) : null}
                    <View className="mt-1 flex-row justify-between border-t border-line pt-2">
                      <Text className="font-bold text-sm text-ink">Total Pesanan</Text>
                      <Text className="font-bold text-base text-rust">{rupiah(order.total)}</Text>
                    </View>
                  </View>
                </Card>

                {order.status === 'menunggu_bayar' ? (
                  <Card className="gap-2">
                    {isSellerOfOrder ? (
                      <Button
                        title="Konfirmasi Pembayaran Diterima"
                        icon="check"
                        loading={loading}
                        onPress={() =>
                          void runAction(
                            () => confirmOrderPayment(order.id, token),
                            'Pembayaran dikonfirmasi lunas.',
                          )
                        }
                      />
                    ) : (
                      <>
                        <Button
                          title="Detail Tagihan"
                          icon="wallet"
                          variant="secondary"
                          onPress={() =>
                            router.push({
                              pathname: '/pembayaran/[pesananId]',
                              params: {
                                pesananId: order.id,
                                expiresAt: order.expires_at,
                                total: String(order.total),
                              },
                            })
                          }
                        />
                        <Button
                          title="Batalkan"
                          icon="close"
                          variant="danger"
                          loading={loading}
                          onPress={() =>
                            void runAction(
                              () => cancelOrder(order.id, token),
                              'Pesanan berhasil dibatalkan.',
                            )
                          }
                        />
                      </>
                    )}
                  </Card>
                ) : null}

                {order.status === 'dikirim' && !isSellerOfOrder ? (
                  <Card className="gap-2">
                    <Button
                      title="Tandai Selesai"
                      icon="check"
                      loading={loading}
                      onPress={() =>
                        void runAction(
                          () => completeOrder(order.id, token),
                          'Pesanan ditandai selesai.',
                        )
                      }
                    />
                  </Card>
                ) : null}

                {warrantyClaimCard}

                {reviewCard}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {!isTablet && order?.status === 'menunggu_bayar' ? (
        <View className="gap-2 border-t border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
          {isSellerOfOrder ? (
            <Button
              title="Konfirmasi Pembayaran Diterima"
              icon="check"
              loading={loading}
              onPress={() =>
                void runAction(
                  () => confirmOrderPayment(order.id, token),
                  'Pembayaran dikonfirmasi lunas.',
                )
              }
            />
          ) : (
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button
                  title="Batalkan"
                  icon="close"
                  variant="danger"
                  loading={loading}
                  onPress={() =>
                    void runAction(
                      () => cancelOrder(order.id, token),
                      'Pesanan berhasil dibatalkan.',
                    )
                  }
                />
              </View>
              <View className="flex-1">
                <Button
                  title="Detail Tagihan"
                  icon="wallet"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: '/pembayaran/[pesananId]',
                      params: {
                        pesananId: order.id,
                        expiresAt: order.expires_at,
                        total: String(order.total),
                      },
                    })
                  }
                />
              </View>
            </View>
          )}
        </View>
      ) : null}

      {!isTablet && order?.status === 'dikirim' && !isSellerOfOrder ? (
        <View className="border-t border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
          <Button
            title="Tandai Selesai"
            icon="check"
            loading={loading}
            onPress={() => void runAction(() => completeOrder(order.id, token), 'Pesanan selesai.')}
          />
        </View>
      ) : null}
      {order ? (
        <ShippingLabelModal
          visible={showPrintLabel}
          onClose={() => setShowPrintLabel(false)}
          order={order}
          resiCode={order.no_resi || generateAutoResi(order)}
          storePhone={storeProfile?.no_hp}
          storeAddress={storeProfile?.alamat_toko}
        />
      ) : null}
    </SafeAreaView>
  );
}

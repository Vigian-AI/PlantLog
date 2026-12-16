import { useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Icon3D } from '../../../shared/ui';
import type { OrderStatus } from '../types';

type Coordinates = {
  latitude?: number | null;
  longitude?: number | null;
  label?: string;
};

type OrderTrackingMapProps = {
  status: OrderStatus;
  kurir?: string;
  noResi?: string;
  origin?: Coordinates;
  destination?: Coordinates;
};

function haversineKm(a: Coordinates, b: Coordinates): number | null {
  if (
    a.latitude === null ||
    a.latitude === undefined ||
    a.longitude === null ||
    a.longitude === undefined ||
    b.latitude === null ||
    b.latitude === undefined ||
    b.longitude === null ||
    b.longitude === undefined
  ) {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLon * sinLon;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function progressForStatus(status: OrderStatus): { ratio: number; label: string } {
  switch (status) {
    case 'menunggu_bayar':
      return { ratio: 0.05, label: 'Menunggu Pembayaran' };
    case 'dibayar':
      return { ratio: 0.2, label: 'Pembayaran Terverifikasi' };
    case 'diproses':
      return { ratio: 0.35, label: 'Sedang Dikemas di Kebun' };
    case 'dikirim':
      return { ratio: 0.72, label: 'Kurir Menuju Lokasi Anda' };
    case 'selesai':
      return { ratio: 1, label: 'Tiba di Tujuan' };
    default:
      return { ratio: 0, label: 'Dibatalkan' };
  }
}

export function OrderTrackingMap({
  status,
  kurir,
  noResi,
  origin,
  destination,
}: OrderTrackingMapProps) {
  const { colors, isDark } = useThemeColors();
  const progress = progressForStatus(status);
  const distanceKm = useMemo(
    () => (origin && destination ? haversineKm(origin, destination) : null),
    [destination, origin],
  );

  // Route coordinates inside SVG viewport (320 x 140)
  const startX = 44;
  const startY = 96;
  const midX = 160;
  const midY = 42;
  const endX = 276;
  const endY = 82;

  const t = progress.ratio;
  const courierX = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * midX + t * t * endX;
  const courierY = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * midY + t * t * endY;

  const mapBg = isDark ? '#18241D' : '#EAE3D2';
  const gridStroke = isDark ? '#26362C' : '#D9CFBB';

  return (
    <View className="gap-3 rounded-2xl border border-line bg-paper p-3.5 dark:border-line-dark dark:bg-paper-dark">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Icon3D name="location" size={20} />
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">
            Peta Pantau Pengiriman
          </Text>
        </View>
        <Badge tone={status === 'selesai' ? 'moss' : 'rust'}>{progress.label}</Badge>
      </View>

      <View className="overflow-hidden rounded-xl border border-border dark:border-border-dark">
        <Svg width="100%" height={140} viewBox="0 0 320 140">
          <Rect x={0} y={0} width={320} height={140} fill={mapBg} />
          {/* Subtle topographic grid */}
          <Line x1={0} y1={35} x2={320} y2={35} stroke={gridStroke} strokeWidth={1} />
          <Line x1={0} y1={70} x2={320} y2={70} stroke={gridStroke} strokeWidth={1} />
          <Line x1={0} y1={105} x2={320} y2={105} stroke={gridStroke} strokeWidth={1} />
          <Line x1={80} y1={0} x2={80} y2={140} stroke={gridStroke} strokeWidth={1} />
          <Line x1={160} y1={0} x2={160} y2={140} stroke={gridStroke} strokeWidth={1} />
          <Line x1={240} y1={0} x2={240} y2={140} stroke={gridStroke} strokeWidth={1} />

          {/* Planned route */}
          <Path
            d={`M ${startX} ${startY} Q ${midX} ${midY} ${endX} ${endY}`}
            stroke={colors.muted}
            strokeWidth={3}
            strokeDasharray="6 5"
            fill="none"
          />

          {/* Origin pin (Toko) */}
          <Circle cx={startX} cy={startY} r={9} fill={colors.leaf} />
          <Circle cx={startX} cy={startY} r={4} fill="#FBF7EC" />

          {/* Destination pin (Pembeli) */}
          <Circle cx={endX} cy={endY} r={9} fill={colors.rust} />
          <Circle cx={endX} cy={endY} r={4} fill="#FBF7EC" />

          {/* Live courier marker */}
          <Circle cx={courierX} cy={courierY} r={11} fill={colors.ink} />
          <Circle cx={courierX} cy={courierY} r={5} fill="#FBF7EC" />
        </Svg>
      </View>

      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">
            Asal Toko
          </Text>
          <Text className="font-bold text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
            {origin?.label || 'Kebun Penjual'}
          </Text>
        </View>
        <View className="items-center px-2">
          <Text className="font-mono text-[10px] text-leaf dark:text-leaf-dark">
            {distanceKm !== null ? `± ${distanceKm.toFixed(1)} km` : kurir?.toUpperCase() || 'KURIR'}
          </Text>
          {noResi ? (
            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">{noResi}</Text>
          ) : null}
        </View>
        <View className="flex-1 items-end">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">
            Tujuan Pembeli
          </Text>
          <Text className="font-bold text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
            {destination?.label || 'Alamat Pembeli'}
          </Text>
        </View>
      </View>
    </View>
  );
}

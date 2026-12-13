import { Text, View } from 'react-native';
import { Icon3D, type Icon3DName } from '../../../shared/ui';
import type { OrderStatus } from '../types';

const statusConfig: Record<
  OrderStatus,
  {
    label: string;
    icon: Icon3DName;
    bg: string;
    border: string;
    text: string;
  }
> = {
  menunggu_bayar: {
    label: 'Belum Bayar',
    icon: 'alarm',
    bg: 'bg-rust/10',
    border: 'border-rust/30',
    text: 'text-rust',
  },
  dibayar: {
    label: 'Dibayar',
    icon: 'wallet',
    bg: 'bg-leaf/10',
    border: 'border-leaf/30',
    text: 'text-leaf',
  },
  diproses: {
    label: 'Dikemas',
    icon: 'box',
    bg: 'bg-ink/10',
    border: 'border-ink/20',
    text: 'text-ink',
  },
  dikirim: {
    label: 'Dikirim',
    icon: 'truck',
    bg: 'bg-moss/10',
    border: 'border-moss/30',
    text: 'text-moss',
  },
  selesai: {
    label: 'Selesai',
    icon: 'check',
    bg: 'bg-leaf/15',
    border: 'border-leaf/40',
    text: 'text-leaf',
  },
  dibatalkan: {
    label: 'Dibatalkan',
    icon: 'close',
    bg: 'bg-canvas',
    border: 'border-border',
    text: 'text-muted',
  },
  kedaluwarsa: {
    label: 'Kedaluwarsa',
    icon: 'alarm',
    bg: 'bg-canvas',
    border: 'border-border',
    text: 'text-muted',
  },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg = statusConfig[status] ?? {
    label: status,
    icon: 'box' as const,
    bg: 'bg-canvas',
    border: 'border-border',
    text: 'text-muted',
  };
  return (
    <View className={`flex-row items-center gap-1 rounded-full border px-2.5 py-1 ${cfg.bg} ${cfg.border}`}>
      <Icon3D name={cfg.icon} size={14} />
      <Text className={`font-mono text-[11px] ${cfg.text}`}>{cfg.label}</Text>
    </View>
  );
}

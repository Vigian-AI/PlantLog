import { Badge } from '../../../shared/ui';
import type { OrderStatus } from '../types';

const statusConfig: Record<OrderStatus, { label: string; tone: 'neutral' | 'moss' | 'rust' | 'ink' }> = {
  menunggu_bayar: { label: 'Menunggu Bayar', tone: 'rust' },
  dibayar: { label: 'Dibayar', tone: 'moss' },
  diproses: { label: 'Diproses', tone: 'ink' },
  dikirim: { label: 'Dikirim', tone: 'ink' },
  selesai: { label: 'Selesai', tone: 'moss' },
  dibatalkan: { label: 'Dibatalkan', tone: 'neutral' },
  kedaluwarsa: { label: 'Kedaluwarsa', tone: 'neutral' },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg = statusConfig[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

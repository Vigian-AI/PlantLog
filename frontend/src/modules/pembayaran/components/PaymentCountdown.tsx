import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { formatRemainingTime } from '../../../shared/lib/format';
import { Icon3D } from '../../../shared/ui';

export function PaymentCountdown({ expiresAt }: { expiresAt?: string }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAt) {
      return;
    }
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  if (!expiresAt) {
    return null;
  }

  return (
    <View className="flex-row items-center justify-between rounded border border-border bg-canvas px-3 py-2">
      <View className="flex-row items-center gap-1.5">
        <Icon3D name="alarm" size={20} />
        <Text className="font-body text-xs text-muted">Bayar dalam</Text>
      </View>
      <Text className="font-mono text-sm text-rust">{formatRemainingTime(expiresAt, nowMs)}</Text>
    </View>
  );
}

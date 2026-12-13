import type { ReactNode } from 'react';
import { View } from 'react-native';

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View className={`rounded border border-line bg-paper p-4 ${className}`}>
      {children}
    </View>
  );
}

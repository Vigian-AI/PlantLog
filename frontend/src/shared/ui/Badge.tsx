import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type BadgeTone = 'neutral' | 'moss' | 'rust' | 'ink';

const toneContainer: Record<BadgeTone, string> = {
  neutral: 'border-border bg-canvas',
  moss: 'border-leaf/30 bg-leaf/10',
  rust: 'border-rust/30 bg-rust/10',
  ink: 'border-ink/20 bg-ink/10',
};

const toneText: Record<BadgeTone, string> = {
  neutral: 'text-muted',
  moss: 'text-leaf',
  rust: 'text-rust',
  ink: 'text-ink',
};

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: BadgeTone;
}) {
  return (
    <View className={`self-start rounded-full border px-2.5 py-1 ${toneContainer[tone]}`}>
      <Text className={`font-mono text-[10px] uppercase tracking-wider ${toneText[tone]}`}>
        {children}
      </Text>
    </View>
  );
}

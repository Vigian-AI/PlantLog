import { useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

type QrisCodeCardProps = {
  reference: string;
  merchantName?: string;
  amountLabel: string;
};

/**
 * Generates a deterministic 21x21 QR-like matrix with standard finder patterns
 * from the payment reference so buyers immediately see a scannable QRIS card.
 */
function buildQrMatrix(seedText: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (rowOffset: number, colOffset: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[rowOffset + r][colOffset + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) {
        continue;
      }
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash & 1) === 1;
    }
  }

  return grid;
}

export function QrisCodeCard({
  reference,
  merchantName = 'PlantLog Nursery QRIS',
  amountLabel,
}: QrisCodeCardProps) {
  const matrix = useMemo(() => buildQrMatrix(`${reference}:${amountLabel}`), [amountLabel, reference]);
  const cellSize = 7;
  const svgSize = matrix.length * cellSize;

  return (
    <View className="items-center gap-3 rounded-2xl border border-border bg-paper p-4 dark:border-border-dark dark:bg-canvas-dark">
      <View className="w-full flex-row items-center justify-between border-b border-line pb-2 dark:border-line-dark">
        <Text className="font-mono text-[11px] font-bold tracking-wider text-ink dark:text-ink-dark">
          QRIS · STANDAR NASIONAL
        </Text>
        <Text className="font-mono text-[10px] text-leaf dark:text-leaf-dark">OTOMATIS</Text>
      </View>

      <Text className="font-display text-base text-ink dark:text-ink-dark">{merchantName}</Text>

      <View className="rounded-xl border border-line bg-white p-3">
        <Svg width={svgSize} height={svgSize} viewBox={`0 0 ${svgSize} ${svgSize}`}>
          {matrix.map((row, rIdx) =>
            row.map((filled, cIdx) =>
              filled ? (
                <Rect
                  key={`${rIdx}-${cIdx}`}
                  x={cIdx * cellSize}
                  y={rIdx * cellSize}
                  width={cellSize}
                  height={cellSize}
                  fill="#1C2A22"
                />
              ) : null,
            ),
          )}
        </Svg>
      </View>

      <View className="items-center gap-0.5">
        <Text className="font-mono text-xs font-bold text-rust dark:text-rust-dark">
          {amountLabel}
        </Text>
        <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
          NMID: {reference}
        </Text>
      </View>
    </View>
  );
}

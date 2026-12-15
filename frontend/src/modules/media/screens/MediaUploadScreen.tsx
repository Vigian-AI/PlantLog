import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { cn } from '../../../shared/lib';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Card, Screen } from '../../../shared/ui';
import { AuthGuard } from '../../auth';
import { ImagePickerField } from '../components/ImagePickerField';
import type { MediaBucket, UploadedMedia } from '../types';

const buckets: { value: MediaBucket; label: string; desc: string }[] = [
  { value: 'foto-tanaman', label: 'Foto Tanaman', desc: 'Bucket foto-tanaman' },
  { value: 'foto-jurnal', label: 'Foto Jurnal', desc: 'Bucket foto-jurnal' },
];

export function MediaUploadScreen() {
  const { colors } = useThemeColors();
  const { isTablet } = useResponsive();
  const [bucket, setBucket] = useState<MediaBucket>('foto-tanaman');
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<UploadedMedia | null>(null);

  const bucketCard = (
    <Card elevated className="gap-3">
      <View className="flex-row items-center gap-2.5">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-100 dark:bg-leaf-dark/20">
          <Ionicons name="cloud-upload-outline" size={20} color={colors.leaf} />
        </View>
        <View className="flex-1">
          <Text className="font-display text-[17px] text-ink dark:text-ink-dark">
            Pilih Bucket Tujuan
          </Text>
          <Text className="font-body text-[12px] text-muted dark:text-muted-dark">
            Validasi JPEG/PNG/WebP maks. 5 MB dengan nama UUID otomatis
          </Text>
        </View>
      </View>

      <View className="flex-row gap-2">
        {buckets.map((item) => {
          const active = bucket === item.value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setBucket(item.value)}
              className={cn(
                'min-h-12 flex-1 justify-center rounded-xl border px-3 py-2',
                active
                  ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                  : 'border-border bg-canvas/70 dark:border-border-dark dark:bg-canvas-dark',
              )}
            >
              <Text
                className={cn(
                  'font-bold text-[13px]',
                  active
                    ? 'text-canvas dark:text-canvas-dark'
                    : 'text-ink dark:text-ink-dark',
                )}
              >
                {item.label}
              </Text>
              <Text
                className={cn(
                  'font-mono text-[9px]',
                  active
                    ? 'text-canvas/75 dark:text-canvas-dark/80'
                    : 'text-muted dark:text-muted-dark',
                )}
              >
                {item.desc}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );

  const pickerCard = (
    <Card elevated>
      <ImagePickerField
        label="Ambil atau Pilih Foto"
        bucket={bucket}
        value={uploadedUrl}
        onChange={(url, media) => {
          setUploadedUrl(url);
          setLastResult(media ?? null);
        }}
      />
    </Card>
  );

  const resultCard = lastResult ? (
    <Card elevated className="gap-2 border-success/40 bg-success/10">
      <Badge tone="success">BERHASIL DIUNGGAH</Badge>
      <Text className="font-mono text-[11px] text-ink dark:text-ink-dark">
        Bucket: {lastResult.bucket}
      </Text>
      <Text className="font-mono text-[11px] text-ink dark:text-ink-dark">
        Tipe: {lastResult.content_type} · {(lastResult.size / 1024).toFixed(1)} KB
      </Text>
      <Text
        selectable
        className="font-mono text-[10px] text-moss dark:text-moss-dark"
      >
        {lastResult.url}
      </Text>
    </Card>
  ) : null;

  return (
    <AuthGuard title="Unggah Foto Media">
      <Screen title="Media & Foto" subtitle="KAMERA · GALERI · UPLOAD" showBack scroll>
        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View className="flex-1 gap-4">
              {bucketCard}
              {resultCard}
            </View>
            <View className="flex-1">{pickerCard}</View>
          </View>
        ) : (
          <View className="gap-4">
            {bucketCard}
            {pickerCard}
            {resultCard}
          </View>
        )}
      </Screen>
    </AuthGuard>
  );
}

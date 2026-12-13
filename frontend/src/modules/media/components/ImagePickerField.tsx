import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { cn } from '../../../shared/lib';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button } from '../../../shared/ui';
import { useMediaUpload } from '../hooks/useMediaUpload';
import type { MediaBucket, MediaPickOptions, UploadedMedia } from '../types';

export type ImagePickerFieldProps = MediaPickOptions & {
  label?: string;
  helperText?: string;
  value?: string | null;
  bucket?: MediaBucket;
  autoUpload?: boolean;
  onChange?: (url: string | null, media?: UploadedMedia) => void;
  className?: string;
};

/**
 * Reusable Camera/Gallery picker with preview, compression, and upload to POST /api/v1/media/upload.
 * Used by seller plant forms, plant journals, and warranty claim forms.
 */
export function ImagePickerField({
  label = 'Foto',
  helperText = 'Format JPEG, PNG, atau WebP (maks. 5 MB). Foto otomatis dikompresi.',
  value,
  bucket = 'foto-tanaman',
  autoUpload = true,
  allowsEditing = true,
  aspect = [4, 3],
  onChange,
  className,
}: ImagePickerFieldProps) {
  const { colors } = useThemeColors();
  const {
    preview,
    uploaded,
    busy,
    uploading,
    error,
    pickFromCamera,
    pickFromGallery,
    upload,
    reset,
  } = useMediaUpload({
    bucket,
    autoUpload,
    allowsEditing,
    aspect,
    onUploaded: (res) => onChange?.(res.url, res),
  });

  const displayUri = preview?.uri ?? value ?? null;

  const handleRemove = () => {
    reset();
    onChange?.(null);
  };

  return (
    <View className={cn('gap-2', className)}>
      {label ? (
        <Text className="font-medium text-[13px] text-ink dark:text-ink-dark">{label}</Text>
      ) : null}

      <View className="overflow-hidden rounded-xl border border-dashed border-border bg-paper dark:border-border-dark dark:bg-paper-dark">
        {displayUri ? (
          <View className="relative h-52 w-full bg-image-fallback dark:bg-image-fallback-dark">
            <Image
              source={{ uri: displayUri }}
              className="h-full w-full"
              resizeMode="cover"
              accessibilityLabel="Pratinjau foto"
            />
            {busy ? (
              <View className="absolute inset-0 items-center justify-center bg-ink/50">
                <ActivityIndicator color="#FBF7EC" />
                <Text className="mt-2 font-mono text-[11px] uppercase tracking-wider text-paper">
                  {uploading ? 'Mengunggah foto...' : 'Memproses foto...'}
                </Text>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Hapus foto"
                onPress={handleRemove}
                className="absolute right-2.5 top-2.5 h-11 w-11 items-center justify-center rounded-full bg-ink/80"
              >
                <Ionicons name="trash-outline" size={18} color="#FBF7EC" />
              </Pressable>
            )}
          </View>
        ) : (
          <View className="items-center justify-center px-4 py-8">
            <View className="mb-2 h-12 w-12 items-center justify-center rounded-full bg-canvas dark:bg-canvas-dark">
              <Ionicons name="camera-outline" size={24} color={colors.moss} />
            </View>
            <Text className="font-medium text-[14px] text-ink dark:text-ink-dark">
              Belum ada foto dipilih
            </Text>
            <Text className="mt-1 text-center font-body text-[12px] text-muted dark:text-muted-dark">
              Ambil langsung dari kamera atau pilih dari galeri
            </Text>
          </View>
        )}

        <View className="flex-row gap-2 border-t border-line p-3 dark:border-line-dark">
          <Button
            label="Kamera"
            variant="secondary"
            size="sm"
            icon="camera-outline"
            disabled={busy}
            onPress={() => void pickFromCamera()}
            className="flex-1"
          />
          <Button
            label="Galeri"
            variant="secondary"
            size="sm"
            icon="images-outline"
            disabled={busy}
            onPress={() => void pickFromGallery()}
            className="flex-1"
          />
          {!autoUpload && preview && !uploaded ? (
            <Button
              label="Unggah"
              variant="primary"
              size="sm"
              icon="cloud-upload-outline"
              loading={uploading}
              onPress={() => void upload()}
            />
          ) : null}
        </View>
      </View>

      {error ? (
        <Text className="font-body text-[12px] text-danger">{error}</Text>
      ) : helperText ? (
        <Text className="font-body text-[12px] text-muted dark:text-muted-dark">{helperText}</Text>
      ) : null}
    </View>
  );
}

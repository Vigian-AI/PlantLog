import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking, Platform } from 'react-native';
import { api } from '../../../core/api';
import type {
  MediaBucket,
  MediaPickOptions,
  PickedImage,
  UploadedMedia,
} from '../types';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_WIDTH = 1440;
const DEFAULT_QUALITY = 0.78;

function showPermissionDeniedAlert(sourceLabel: string, canAskAgain: boolean) {
  const message = canAskAgain
    ? `PlantLog memerlukan izin ${sourceLabel} untuk mengambil atau memilih foto.`
    : `Izin ${sourceLabel} ditolak secara permanen. Aktifkan izin melalui Pengaturan perangkat Anda.`;

  if (!canAskAgain && Platform.OS !== 'web') {
    Alert.alert(`Izin ${sourceLabel} Diperlukan`, message, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Buka Pengaturan', onPress: () => void Linking.openSettings() },
    ]);
  }
  return message;
}

export async function ensureCameraPermission(): Promise<{ granted: boolean; message?: string }> {
  if (Platform.OS === 'web') {
    return { granted: true };
  }
  const existing = await ImagePicker.getCameraPermissionsAsync();
  if (existing.granted) {
    return { granted: true };
  }
  const requested = await ImagePicker.requestCameraPermissionsAsync();
  if (requested.granted) {
    return { granted: true };
  }
  const message = showPermissionDeniedAlert('kamera', requested.canAskAgain);
  return { granted: false, message };
}

export async function ensureLibraryPermission(): Promise<{ granted: boolean; message?: string }> {
  if (Platform.OS === 'web') {
    return { granted: true };
  }
  const existing = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (existing.granted) {
    return { granted: true };
  }
  const requested = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (requested.granted) {
    return { granted: true };
  }
  const message = showPermissionDeniedAlert('galeri', requested.canAskAgain);
  return { granted: false, message };
}

async function measureUriSize(uri: string): Promise<number | undefined> {
  try {
    const resp = await fetch(uri);
    const blob = await resp.blob();
    return blob.size;
  } catch {
    return undefined;
  }
}

/**
 * Compresses and resizes an image progressively until the output is strictly under 5 MB.
 */
export async function compressImage(
  asset: { uri: string; width?: number; height?: number },
  options: MediaPickOptions = {},
): Promise<PickedImage> {
  const initialMaxWidth = options.maxWidth ?? DEFAULT_MAX_WIDTH;
  const initialQuality = options.compressQuality ?? DEFAULT_QUALITY;

  const passes: { maxWidth: number; quality: number }[] = [
    { maxWidth: initialMaxWidth, quality: initialQuality },
    { maxWidth: Math.min(initialMaxWidth, 1080), quality: Math.min(initialQuality, 0.6) },
    { maxWidth: Math.min(initialMaxWidth, 800), quality: 0.45 },
  ];

  let lastResult: PickedImage | null = null;

  for (const pass of passes) {
    const context = ImageManipulator.manipulate(asset.uri);
    if (!asset.width || asset.width > pass.maxWidth) {
      context.resize({ width: pass.maxWidth });
    }

    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: pass.quality,
    });

    const size = await measureUriSize(saved.uri);
    lastResult = {
      uri: saved.uri,
      width: saved.width,
      height: saved.height,
      mimeType: 'image/jpeg',
      fileName: `plantlog-${Date.now()}.jpg`,
      fileSize: size,
    };

    if (size === undefined || size < MAX_IMAGE_SIZE_BYTES) {
      return lastResult;
    }
  }

  if (lastResult?.fileSize && lastResult.fileSize >= MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Ukuran foto masih melebihi 5 MB setelah kompresi. Pilih foto lain.');
  }

  return lastResult!;
}

export async function pickImageFromCamera(
  options: MediaPickOptions = {},
): Promise<PickedImage | null> {
  const permission = await ensureCameraPermission();
  if (!permission.granted) {
    throw new Error(permission.message ?? 'Izin kamera tidak diberikan.');
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: options.allowsEditing ?? true,
    aspect: options.aspect ?? [4, 3],
    quality: 0.9,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];
  return compressImage(asset, options);
}

export async function pickImageFromGallery(
  options: MediaPickOptions = {},
): Promise<PickedImage | null> {
  const permission = await ensureLibraryPermission();
  if (!permission.granted) {
    throw new Error(permission.message ?? 'Izin galeri tidak diberikan.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: options.allowsEditing ?? true,
    aspect: options.aspect ?? [4, 3],
    quality: 0.9,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];
  return compressImage(asset, options);
}

export async function uploadMedia(
  image: PickedImage,
  bucket: MediaBucket = 'foto-tanaman',
): Promise<UploadedMedia> {
  const formData = new FormData();
  formData.append('bucket', bucket);

  if (Platform.OS === 'web') {
    const blobResponse = await fetch(image.uri);
    const blob = await blobResponse.blob();
    if (blob.size >= MAX_IMAGE_SIZE_BYTES) {
      throw new Error('Ukuran foto setelah kompresi masih melebihi 5 MB.');
    }
    formData.append('file', blob, image.fileName);
  } else {
    formData.append('file', {
      uri: image.uri,
      name: image.fileName,
      type: image.mimeType || 'image/jpeg',
    } as unknown as Blob);
  }

  return api.upload<UploadedMedia>('/media/upload', formData);
}

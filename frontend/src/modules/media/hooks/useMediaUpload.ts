import { useCallback, useState } from 'react';
import {
  pickImageFromCamera,
  pickImageFromGallery,
  uploadMedia,
} from '../services/media';
import type {
  MediaBucket,
  MediaPickOptions,
  MediaSource,
  PickedImage,
  UploadedMedia,
} from '../types';

export type UseMediaUploadOptions = MediaPickOptions & {
  bucket?: MediaBucket;
  autoUpload?: boolean;
  onUploaded?: (result: UploadedMedia) => void;
};

export function useMediaUpload(options: UseMediaUploadOptions = {}) {
  const {
    bucket = 'foto-tanaman',
    autoUpload = false,
    onUploaded,
    allowsEditing,
    aspect,
    maxWidth,
    compressQuality,
  } = options;

  const [preview, setPreview] = useState<PickedImage | null>(null);
  const [uploaded, setUploaded] = useState<UploadedMedia | null>(null);
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (imageToUpload?: PickedImage): Promise<UploadedMedia | null> => {
      const target = imageToUpload ?? preview;
      if (!target) {
        setError('Pilih foto terlebih dahulu sebelum mengunggah.');
        return null;
      }

      setUploading(true);
      setError(null);
      try {
        const result = await uploadMedia(target, bucket);
        setUploaded(result);
        onUploaded?.(result);
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
        setError(message);
        return null;
      } finally {
        setUploading(false);
      }
    },
    [bucket, onUploaded, preview],
  );

  const pick = useCallback(
    async (source: MediaSource): Promise<PickedImage | null> => {
      setPicking(true);
      setError(null);
      try {
        const pickOpts: MediaPickOptions = {
          allowsEditing,
          aspect,
          maxWidth,
          compressQuality,
        };
        const image =
          source === 'camera'
            ? await pickImageFromCamera(pickOpts)
            : await pickImageFromGallery(pickOpts);

        if (!image) {
          return null;
        }

        setPreview(image);
        setUploaded(null);

        if (autoUpload) {
          await upload(image);
        }
        return image;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal mengambil foto.';
        setError(message);
        return null;
      } finally {
        setPicking(false);
      }
    },
    [allowsEditing, aspect, autoUpload, compressQuality, maxWidth, upload],
  );

  const reset = useCallback(() => {
    setPreview(null);
    setUploaded(null);
    setError(null);
  }, []);

  return {
    preview,
    uploaded,
    picking,
    uploading,
    busy: picking || uploading,
    error,
    pickFromCamera: () => pick('camera'),
    pickFromGallery: () => pick('gallery'),
    upload,
    reset,
  };
}

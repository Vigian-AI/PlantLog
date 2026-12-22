import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { apiRequest, getApiUrl } from '../../../core/api/client';
import { Icon3D } from '../../../shared/ui';

const plantPhotoCache = new Map<string, string>();

type ProductThumbProps = {
  fotoTanaman?: string;
  tanamanId?: string;
  namaTanaman?: string;
  width?: number;
};

export function ProductThumb({
  fotoTanaman,
  tanamanId,
  width = 45,
}: ProductThumbProps) {
  const [failed, setFailed] = useState(false);
  const [resolvedUri, setResolvedUri] = useState<string>(() => {
    const direct = fotoTanaman?.trim() || '';
    if (direct) return direct;
    return tanamanId ? plantPhotoCache.get(tanamanId) ?? '' : '';
  });

  useEffect(() => {
    const direct = fotoTanaman?.trim() || '';
    if (direct) {
      setResolvedUri(direct);
      setFailed(false);
      return;
    }
    if (!tanamanId) {
      setResolvedUri('');
      return;
    }
    const cached = plantPhotoCache.get(tanamanId);
    if (cached) {
      setResolvedUri(cached);
      setFailed(false);
      return;
    }
    if (!getApiUrl()) {
      return;
    }
    let active = true;
    void apiRequest<{ foto_tanaman?: string; galeri_foto?: string[] }>(
      `/tanaman/${encodeURIComponent(tanamanId)}`,
      { method: 'GET', skipAuth: true },
    )
      .then((plant) => {
        const photo = plant?.foto_tanaman?.trim() || plant?.galeri_foto?.[0]?.trim() || '';
        if (photo) {
          plantPhotoCache.set(tanamanId, photo);
          if (active) {
            setResolvedUri(photo);
            setFailed(false);
          }
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [fotoTanaman, tanamanId]);

  const uri = resolvedUri;

  return (
    <View
      className="items-center justify-center overflow-hidden rounded border border-line bg-canvas"
      style={{ width, aspectRatio: 3 / 4 }}
    >
      {uri && !failed ? (
        <Image
          key={uri}
          source={{ uri }}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Icon3D name="plant" size={Math.round(width * 0.72)} />
      )}
    </View>
  );
}

import { useState } from 'react';
import { Image, View } from 'react-native';
import { Icon3D } from '../../../shared/ui';
import { previewPlants } from '../../tanaman/data/previewPlants';

type ProductThumbProps = {
  fotoTanaman?: string;
  tanamanId?: string;
  namaTanaman?: string;
  width?: number;
};

export function ProductThumb({
  fotoTanaman,
  tanamanId,
  namaTanaman,
  width = 45,
}: ProductThumbProps) {
  const [failed, setFailed] = useState(false);

  const fallbackPlant = previewPlants.find(
    (p) =>
      (tanamanId && p.id === tanamanId) ||
      (namaTanaman && p.nama_tanaman.toLowerCase() === namaTanaman.toLowerCase()),
  );
  const uri = fotoTanaman?.trim() || fallbackPlant?.foto_tanaman || '';

  return (
    <View
      className="items-center justify-center overflow-hidden rounded border border-line bg-canvas"
      style={{ width, aspectRatio: 3 / 4 }}
    >
      {uri && !failed ? (
        <Image
          source={{ uri }}
          className="h-full w-full"
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Icon3D name="plant" size={Math.round(width * 0.72)} />
      )}
    </View>
  );
}

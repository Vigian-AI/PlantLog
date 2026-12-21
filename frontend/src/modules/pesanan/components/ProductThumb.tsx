import { useState } from 'react';
import { Image, View } from 'react-native';
import { Icon3D } from '../../../shared/ui';

type ProductThumbProps = {
  fotoTanaman?: string;
  tanamanId?: string;
  namaTanaman?: string;
  width?: number;
};

export function ProductThumb({
  fotoTanaman,
  width = 45,
}: ProductThumbProps) {
  const [failed, setFailed] = useState(false);

  const uri = fotoTanaman?.trim() || '';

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

export type MediaBucket = 'foto-tanaman' | 'foto-jurnal';

export type MediaSource = 'camera' | 'gallery';

export type PickedImage = {
  uri: string;
  width?: number;
  height?: number;
  mimeType: string;
  fileName: string;
  fileSize?: number;
};

export type UploadedMedia = {
  url: string;
  path: string;
  bucket: string;
  content_type: string;
  size: number;
};

export type MediaPickOptions = {
  allowsEditing?: boolean;
  aspect?: [number, number];
  maxWidth?: number;
  compressQuality?: number;
};

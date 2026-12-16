import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import { asyncStorageAdapter } from '../../../core/supabase/storage';

export type PlantReview = {
  id: string;
  pesanan_id: string;
  tanaman_id: string;
  pembeli_id: string;
  penjual_id?: string | null;
  rating: number;
  komentar?: string | null;
  created_at: string;
};

const REVIEWS_KEY = 'plantlog_plant_reviews';

function isUuid(val?: string | null): boolean {
  return Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
}

async function readLocalReviews(): Promise<PlantReview[]> {
  try {
    const raw = await asyncStorageAdapter.getItem(REVIEWS_KEY);
    return raw ? (JSON.parse(raw) as PlantReview[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalReviews(list: PlantReview[]): Promise<void> {
  try {
    await asyncStorageAdapter.setItem(REVIEWS_KEY, JSON.stringify(list));
  } catch {
    // Abaikan
  }
}

export async function listPlantReviews(tanamanId: string): Promise<PlantReview[]> {
  if (isSupabaseConfigured && isUuid(tanamanId)) {
    try {
      const { data, error } = await supabase
        .from('ulasan_tanaman')
        .select('id,pesanan_id,tanaman_id,pembeli_id,penjual_id,rating,komentar,created_at')
        .eq('tanaman_id', tanamanId)
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return data as PlantReview[];
      }
    } catch {
      // Fallback ke lokal
    }
  }
  const local = await readLocalReviews();
  return local.filter((r) => r.tanaman_id === tanamanId);
}

export async function submitPlantReview(params: {
  pesananId: string;
  tanamanId: string;
  pembeliId: string;
  penjualId?: string;
  rating: number;
  komentar: string;
}): Promise<PlantReview> {
  const cleanRating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const cleanComment = params.komentar.trim();

  if (
    isSupabaseConfigured &&
    isUuid(params.pesananId) &&
    isUuid(params.tanamanId) &&
    isUuid(params.pembeliId)
  ) {
    try {
      const { data, error } = await supabase
        .from('ulasan_tanaman')
        .upsert(
          {
            pesanan_id: params.pesananId,
            tanaman_id: params.tanamanId,
            pembeli_id: params.pembeliId,
            penjual_id: isUuid(params.penjualId) ? params.penjualId : null,
            rating: cleanRating,
            komentar: cleanComment,
          },
          { onConflict: 'pesanan_id,tanaman_id,pembeli_id' },
        )
        .select('id,pesanan_id,tanaman_id,pembeli_id,penjual_id,rating,komentar,created_at')
        .single();
      if (!error && data) {
        return data as PlantReview;
      }
    } catch {
      // Fallback ke lokal
    }
  }

  const review: PlantReview = {
    id: `rev-${Date.now()}`,
    pesanan_id: params.pesananId,
    tanaman_id: params.tanamanId,
    pembeli_id: params.pembeliId,
    penjual_id: params.penjualId ?? null,
    rating: cleanRating,
    komentar: cleanComment,
    created_at: new Date().toISOString(),
  };
  const existing = await readLocalReviews();
  const filtered = existing.filter(
    (r) =>
      !(
        r.pesanan_id === params.pesananId &&
        r.tanaman_id === params.tanamanId &&
        r.pembeli_id === params.pembeliId
      ),
  );
  await writeLocalReviews([review, ...filtered]);
  return review;
}

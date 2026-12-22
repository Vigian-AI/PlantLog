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
  foto_url?: string | null;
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

async function upsertLocalReview(review: PlantReview): Promise<void> {
  const existing = await readLocalReviews();
  const filtered = existing.filter(
    (r) =>
      !(
        r.pesanan_id === review.pesanan_id &&
        r.tanaman_id === review.tanaman_id &&
        r.pembeli_id === review.pembeli_id
      ),
  );
  await writeLocalReviews([review, ...filtered]);
}

function reviewKey(r: Pick<PlantReview, 'pesanan_id' | 'tanaman_id' | 'pembeli_id'>): string {
  return `${r.pesanan_id}:${r.tanaman_id}:${r.pembeli_id}`;
}

export async function listPlantReviews(tanamanId: string): Promise<PlantReview[]> {
  const local = await readLocalReviews();
  const localByKey = new Map(local.map((r) => [reviewKey(r), r]));

  if (isSupabaseConfigured && isUuid(tanamanId)) {
    try {
      const { data, error } = await supabase
        .from('ulasan_tanaman')
        .select('id,pesanan_id,tanaman_id,pembeli_id,penjual_id,rating,komentar,created_at')
        .eq('tanaman_id', tanamanId)
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return (data as PlantReview[]).map((row) => ({
          ...row,
          foto_url: row.foto_url ?? localByKey.get(reviewKey(row))?.foto_url ?? null,
        }));
      }
    } catch {
      // Fallback ke lokal
    }
  }
  return local.filter((r) => r.tanaman_id === tanamanId);
}

export async function getOrderPlantReview(params: {
  pesananId: string;
  tanamanId: string;
  pembeliId: string;
}): Promise<PlantReview | null> {
  const local = await readLocalReviews();
  const localMatch = local.find(
    (r) =>
      r.pesanan_id === params.pesananId &&
      r.tanaman_id === params.tanamanId &&
      r.pembeli_id === params.pembeliId,
  );

  if (
    isSupabaseConfigured &&
    isUuid(params.pesananId) &&
    isUuid(params.tanamanId) &&
    isUuid(params.pembeliId)
  ) {
    try {
      const { data, error } = await supabase
        .from('ulasan_tanaman')
        .select('id,pesanan_id,tanaman_id,pembeli_id,penjual_id,rating,komentar,created_at')
        .eq('pesanan_id', params.pesananId)
        .eq('tanaman_id', params.tanamanId)
        .eq('pembeli_id', params.pembeliId)
        .maybeSingle();
      if (!error && data) {
        const merged: PlantReview = {
          ...(data as PlantReview),
          foto_url: (data as PlantReview).foto_url ?? localMatch?.foto_url ?? null,
        };
        await upsertLocalReview(merged);
        return merged;
      }
    } catch {
      // Fallback ke lokal
    }
  }

  return localMatch ?? null;
}

export async function submitPlantReview(params: {
  pesananId: string;
  tanamanId: string;
  pembeliId: string;
  penjualId?: string;
  rating: number;
  komentar: string;
  fotoUrl?: string | null;
}): Promise<PlantReview> {
  const cleanRating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const cleanComment = params.komentar.trim();
  const cleanPhoto = params.fotoUrl?.trim() || null;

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
        const saved: PlantReview = {
          ...(data as PlantReview),
          foto_url: cleanPhoto,
        };
        await upsertLocalReview(saved);
        return saved;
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
    foto_url: cleanPhoto,
    created_at: new Date().toISOString(),
  };
  await upsertLocalReview(review);
  return review;
}

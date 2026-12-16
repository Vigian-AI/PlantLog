import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import { asyncStorageAdapter } from '../../../core/supabase/storage';

const wishlistKey = (userId: string) => `plantlog_wishlist_${userId}`;

function isUuid(val?: string): boolean {
  return Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
}

async function readLocalWishlist(userId: string): Promise<string[]> {
  try {
    const raw = await asyncStorageAdapter.getItem(wishlistKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

async function writeLocalWishlist(userId: string, ids: string[]): Promise<void> {
  try {
    await asyncStorageAdapter.setItem(wishlistKey(userId), JSON.stringify(ids));
  } catch {
    // Abaikan kegagalan cache lokal
  }
}

export async function loadWishlist(userId = 'guest'): Promise<string[]> {
  const local = await readLocalWishlist(userId);
  if (isSupabaseConfigured && isUuid(userId)) {
    try {
      const { data, error } = await supabase
        .from('wishlist')
        .select('tanaman_id')
        .eq('user_id', userId);
      if (!error && Array.isArray(data)) {
        const remoteIds = data
          .map((row: { tanaman_id?: string }) => row.tanaman_id)
          .filter((id): id is string => Boolean(id));
        const merged = Array.from(new Set([...remoteIds, ...local]));
        await writeLocalWishlist(userId, merged);
        return merged;
      }
    } catch {
      // Gunakan cache lokal
    }
  }
  return local;
}

export async function toggleWishlistItem(
  plantId: string,
  currentlyLiked: boolean,
  userId = 'guest',
): Promise<string[]> {
  const current = await readLocalWishlist(userId);
  const next = currentlyLiked
    ? current.filter((id) => id !== plantId)
    : Array.from(new Set([plantId, ...current]));
  await writeLocalWishlist(userId, next);

  if (isSupabaseConfigured && isUuid(userId) && isUuid(plantId)) {
    try {
      if (currentlyLiked) {
        await supabase
          .from('wishlist')
          .delete()
          .eq('user_id', userId)
          .eq('tanaman_id', plantId);
      } else {
        await supabase
          .from('wishlist')
          .upsert({ user_id: userId, tanaman_id: plantId }, { onConflict: 'user_id,tanaman_id' });
      }
    } catch {
      // Tetap gunakan cache lokal
    }
  }
  return next;
}

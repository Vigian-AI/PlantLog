import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import { asyncStorageAdapter } from '../../../core/supabase/storage';
import type { ChatConversation, ChatMessage } from '../types';

const CHAT_CONV_KEY = 'plantlog_chat_conversations';
const CHAT_MSG_KEY = 'plantlog_chat_messages';

function isUuid(val?: string | null): boolean {
  return Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
}

async function readLocalConvs(): Promise<ChatConversation[]> {
  try {
    const raw = await asyncStorageAdapter.getItem(CHAT_CONV_KEY);
    return raw ? (JSON.parse(raw) as ChatConversation[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalConvs(list: ChatConversation[]): Promise<void> {
  try {
    await asyncStorageAdapter.setItem(CHAT_CONV_KEY, JSON.stringify(list));
  } catch {
    // Abaikan kegagalan cache lokal
  }
}

async function readLocalMessages(): Promise<ChatMessage[]> {
  try {
    const raw = await asyncStorageAdapter.getItem(CHAT_MSG_KEY);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalMessages(list: ChatMessage[]): Promise<void> {
  try {
    await asyncStorageAdapter.setItem(CHAT_MSG_KEY, JSON.stringify(list));
  } catch {
    // Abaikan kegagalan cache lokal
  }
}

function resolveCounterpartyName(conv: ChatConversation, currentUserId?: string): string {
  if (currentUserId) {
    if (conv.pembeli_id === currentUserId) {
      return conv.nama_penjual || conv.nama_lawan || 'Toko Penjual';
    }
    if (conv.penjual_id === currentUserId) {
      return conv.nama_pembeli || conv.nama_lawan || 'Pembeli';
    }
  }
  return conv.nama_lawan || conv.nama_penjual || conv.nama_pembeli || 'Percakapan';
}

export async function openOrCreateConversation(params: {
  buyerId: string;
  buyerName?: string;
  sellerId: string;
  sellerName?: string;
  tanamanId?: string;
  plantName?: string;
}): Promise<ChatConversation> {
  const { buyerId, buyerName, sellerId, sellerName, tanamanId, plantName } = params;

  if (isSupabaseConfigured && isUuid(buyerId) && isUuid(sellerId)) {
    try {
      const { data: existing } = await supabase
        .from('percakapan')
        .select('*')
        .eq('pembeli_id', buyerId)
        .eq('penjual_id', sellerId)
        .maybeSingle();

      if (existing) {
        const row = existing as ChatConversation;
        const patch: Record<string, unknown> = {};
        if (buyerName && !row.nama_pembeli) patch.nama_pembeli = buyerName;
        if (sellerName && !row.nama_penjual) patch.nama_penjual = sellerName;
        if (plantName && !row.nama_tanaman) patch.nama_tanaman = plantName;
        if (Object.keys(patch).length > 0) {
          await supabase.from('percakapan').update(patch).eq('id', row.id);
        }
        return {
          ...row,
          nama_pembeli: row.nama_pembeli || buyerName || null,
          nama_penjual: row.nama_penjual || sellerName || null,
          nama_lawan: sellerName || row.nama_penjual || 'Penjual PlantLog',
          nama_tanaman: plantName || row.nama_tanaman,
        };
      }

      const insertPayload: Record<string, unknown> = {
        pembeli_id: buyerId,
        penjual_id: sellerId,
      };
      if (buyerName) insertPayload.nama_pembeli = buyerName;
      if (sellerName) insertPayload.nama_penjual = sellerName;
      if (plantName) insertPayload.nama_tanaman = plantName;
      if (isUuid(tanamanId)) {
        insertPayload.tanaman_id = tanamanId;
      }

      const { data: created, error } = await supabase
        .from('percakapan')
        .insert(insertPayload)
        .select('*')
        .single();

      if (!error && created) {
        return {
          ...(created as ChatConversation),
          nama_lawan: sellerName || (created as ChatConversation).nama_penjual || 'Penjual PlantLog',
          nama_tanaman: plantName || (created as ChatConversation).nama_tanaman,
        };
      }
    } catch {
      // Fallback ke penyimpanan lokal bila tabel percakapan belum dimigrasi
    }
  }

  const local = await readLocalConvs();
  const found = local.find((c) => c.pembeli_id === buyerId && c.penjual_id === sellerId);
  if (found) {
    return {
      ...found,
      nama_pembeli: found.nama_pembeli || buyerName || null,
      nama_penjual: found.nama_penjual || sellerName || null,
      nama_lawan: sellerName || found.nama_penjual || found.nama_lawan || 'Penjual PlantLog',
      nama_tanaman: plantName || found.nama_tanaman,
    };
  }

  const created: ChatConversation = {
    id: `chat-${buyerId}-${sellerId}`,
    pembeli_id: buyerId,
    penjual_id: sellerId,
    tanaman_id: tanamanId ?? null,
    nama_pembeli: buyerName || null,
    nama_penjual: sellerName || null,
    nama_lawan: sellerName || 'Penjual PlantLog',
    nama_tanaman: plantName,
    last_message: null,
    last_message_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  };
  await writeLocalConvs([created, ...local]);
  return created;
}

export async function listConversations(userId: string): Promise<ChatConversation[]> {
  if (isSupabaseConfigured && isUuid(userId)) {
    try {
      const { data, error } = await supabase
        .from('percakapan')
        .select('*')
        .or(`pembeli_id.eq.${userId},penjual_id.eq.${userId}`)
        .order('last_message_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        return (data as ChatConversation[]).map((c) => ({
          ...c,
          nama_lawan: resolveCounterpartyName(c, userId),
        }));
      }
    } catch {
      // Fallback ke penyimpanan lokal
    }
  }

  const local = await readLocalConvs();
  return local
    .filter((c) => c.pembeli_id === userId || c.penjual_id === userId)
    .map((c) => ({
      ...c,
      nama_lawan: resolveCounterpartyName(c, userId),
    }))
    .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
}

export async function getConversationById(
  id: string,
  currentUserId?: string,
): Promise<ChatConversation | null> {
  if (isSupabaseConfigured && isUuid(id)) {
    try {
      const { data, error } = await supabase
        .from('percakapan')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        const conv = data as ChatConversation;
        return {
          ...conv,
          nama_lawan: resolveCounterpartyName(conv, currentUserId),
        };
      }
    } catch {
      // Fallback ke lokal
    }
  }
  const local = await readLocalConvs();
  const found = local.find((c) => c.id === id) ?? null;
  if (!found) return null;
  return {
    ...found,
    nama_lawan: resolveCounterpartyName(found, currentUserId),
  };
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  if (isSupabaseConfigured && isUuid(conversationId)) {
    try {
      const { data, error } = await supabase
        .from('pesan')
        .select('*')
        .eq('percakapan_id', conversationId)
        .order('created_at', { ascending: true });
      if (!error && Array.isArray(data)) {
        return data as ChatMessage[];
      }
    } catch {
      // Fallback ke lokal
    }
  }

  const all = await readLocalMessages();
  return all
    .filter((m) => m.percakapan_id === conversationId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function sendMessage(params: {
  conversationId: string;
  senderId: string;
  text: string;
}): Promise<ChatMessage> {
  const cleanText = params.text.trim();
  const now = new Date().toISOString();

  if (isSupabaseConfigured && isUuid(params.conversationId) && isUuid(params.senderId)) {
    try {
      const { data, error } = await supabase
        .from('pesan')
        .insert({
          percakapan_id: params.conversationId,
          pengirim_id: params.senderId,
          isi: cleanText,
        })
        .select('*')
        .single();

      if (!error && data) {
        await supabase
          .from('percakapan')
          .update({ last_message: cleanText, last_message_at: now })
          .eq('id', params.conversationId);
        return data as ChatMessage;
      }
    } catch {
      // Fallback ke lokal
    }
  }

  const msg: ChatMessage = {
    id: `msg-${Date.now()}`,
    percakapan_id: params.conversationId,
    pengirim_id: params.senderId,
    isi: cleanText,
    dibaca: false,
    created_at: now,
  };
  const allMsgs = await readLocalMessages();
  await writeLocalMessages([...allMsgs, msg]);

  const allConvs = await readLocalConvs();
  await writeLocalConvs(
    allConvs.map((c) =>
      c.id === params.conversationId
        ? { ...c, last_message: cleanText, last_message_at: now }
        : c,
    ),
  );
  return msg;
}

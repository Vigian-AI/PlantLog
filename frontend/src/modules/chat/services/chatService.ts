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

export async function openOrCreateConversation(params: {
  buyerId: string;
  sellerId: string;
  sellerName?: string;
  tanamanId?: string;
  plantName?: string;
}): Promise<ChatConversation> {
  const { buyerId, sellerId, sellerName, tanamanId, plantName } = params;

  if (isSupabaseConfigured && isUuid(buyerId) && isUuid(sellerId)) {
    try {
      const { data: existing } = await supabase
        .from('percakapan')
        .select('*')
        .eq('pembeli_id', buyerId)
        .eq('penjual_id', sellerId)
        .maybeSingle();

      if (existing) {
        return {
          ...(existing as ChatConversation),
          nama_lawan: sellerName || 'Penjual PlantLog',
          nama_tanaman: plantName,
        };
      }

      const insertPayload: Record<string, unknown> = {
        pembeli_id: buyerId,
        penjual_id: sellerId,
      };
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
          nama_lawan: sellerName || 'Penjual PlantLog',
          nama_tanaman: plantName,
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
      nama_lawan: sellerName || found.nama_lawan || 'Penjual PlantLog',
      nama_tanaman: plantName || found.nama_tanaman,
    };
  }

  const created: ChatConversation = {
    id: `chat-${buyerId}-${sellerId}`,
    pembeli_id: buyerId,
    penjual_id: sellerId,
    tanaman_id: tanamanId ?? null,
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
          nama_lawan:
            c.pembeli_id === userId ? c.nama_lawan || 'Toko Penjual' : c.nama_lawan || 'Pembeli',
        }));
      }
    } catch {
      // Fallback ke penyimpanan lokal
    }
  }

  const local = await readLocalConvs();
  return local
    .filter((c) => c.pembeli_id === userId || c.penjual_id === userId)
    .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
}

export async function getConversationById(id: string): Promise<ChatConversation | null> {
  if (isSupabaseConfigured && isUuid(id)) {
    try {
      const { data, error } = await supabase
        .from('percakapan')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        return data as ChatConversation;
      }
    } catch {
      // Fallback ke lokal
    }
  }
  const local = await readLocalConvs();
  return local.find((c) => c.id === id) ?? null;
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

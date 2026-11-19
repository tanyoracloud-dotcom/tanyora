import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
type TelegramDatabase = { public: {
 Tables: Record<string, never>; Views: Record<string, never>;
 Functions: { telegram_api_key: { Args: Record<string, never>; Returns: string } };
 Enums: Record<string, never>; CompositeTypes: Record<string, never>;
} };
const telegramClient = supabase as unknown as SupabaseClient<TelegramDatabase>;
export async function readTelegramKey() {
 const { data, error } = await telegramClient.rpc('telegram_api_key');
 if (error) throw error;
 if (!data || !/^[A-Za-z]{15}$/.test(data)) throw new Error('API key unavailable');
 return data;
}
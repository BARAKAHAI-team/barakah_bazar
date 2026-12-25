import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

let cachedPublicClient: SupabaseClient<Database> | null = null;

// Cookie-less public client used for cacheable catalog reads (ISR / static rendering)
export function createPublicClient() {
  if (cachedPublicClient) return cachedPublicClient;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  cachedPublicClient = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedPublicClient;
}

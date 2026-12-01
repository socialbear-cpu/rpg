import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadConfig } from '../config.js';

const quotaRetryAfter = new WeakMap<SupabaseClient, number>();
export function databaseQuotaRetryAfter(client: SupabaseClient) { return quotaRetryAfter.get(client); }

export function createUserSupabaseClient(accessToken: string): SupabaseClient {
  const config = loadConfig(process.env);
  const client = createClient(config.supabaseUrl, config.supabasePublishableKey, {
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
      fetch: async (input, init) => {
        const response = await fetch(input, init);
        if (response.status === 429) {
          const retry = Number(response.headers.get('Retry-After'));
          quotaRetryAfter.set(client, Number.isFinite(retry) && retry > 0 ? Math.min(retry, 3600) : 60);
        }
        return response;
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return client;
}

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  rawSupabaseUrl,
  rawSupabaseAnonKey
} from './supabaseConfig';

export { isSupabaseConfigured };

// Use inert syntactically valid placeholders ONLY to instantiate the exported client
// when env vars are missing; all callers check isSupabaseConfigured() before querying.
const clientUrl = isSupabaseConfigured() ? rawSupabaseUrl : 'https://unconfigured.invalid';
const clientAnonKey = isSupabaseConfigured() ? rawSupabaseAnonKey : 'unconfigured-anon-key';

export const supabase: SupabaseClient = createClient(clientUrl, clientAnonKey, {
  auth: {
    persistSession: typeof window !== 'undefined' && isSupabaseConfigured(),
    autoRefreshToken: typeof window !== 'undefined' && isSupabaseConfigured(),
    detectSessionInUrl: typeof window !== 'undefined' && isSupabaseConfigured()
  }
});

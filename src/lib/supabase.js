// Client Supabase unique, partagé par les pages joueur et admin.
// L'URL et la clé "anon" sont publiques par nature : la sécurité repose sur la RLS.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** true si les variables d'environnement sont renseignées */
export const supabaseConfigured = Boolean(url && anonKey);

export const supabase = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
      realtime: { params: { eventsPerSecond: 10 } },
    })
  : null;

/**
 * Vérifie la liaison avec Supabase via la fonction RPC publique `ping()`.
 * @returns {Promise<{ok: boolean, detail: string}>}
 */
export async function pingSupabase() {
  if (!supabase) return { ok: false, detail: 'Variables VITE_SUPABASE_* absentes' };
  const { data, error } = await supabase.rpc('ping');
  if (error) return { ok: false, detail: error.message };
  return { ok: data === 'pong', detail: `Réponse serveur : ${data}` };
}

// Écran « Hello BSE » de la phase 0 : vérifie la liaison avec Supabase.
import { pingSupabase } from './supabase.js';

export async function renderHello(main, pageName) {
  main.innerHTML = `
    <h1 style="font-size:48px;margin:0 0 8px">HELLO BSE</h1>
    <p style="font-size:22px;margin:0 0 16px">BSE COMMS — ${pageName} — phase 0</p>
    <p id="status" style="font-size:22px">Test de la liaison Supabase…</p>`;
  const { ok, detail } = await pingSupabase();
  const status = main.querySelector('#status');
  status.textContent = `${ok ? '🟢 Supabase connecté' : '🔴 Supabase non joignable'} — ${detail}`;
}

// Fonction serveur « notify » : après l'envoi d'un message, l'app de l'émetteur l'appelle
// avec l'id du message. On vérifie que l'appelant est bien l'émetteur, on calcule les
// destinataires (mêmes règles que la lecture), puis on envoie une notification Web Push
// à chacun de leurs téléphones abonnés (alerte même écran éteint).
//
// Secrets requis (npx supabase secrets set …) : VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT.
// SUPABASE_URL, SUPABASE_ANON_KEY et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const CATEGORIES: Record<number, string> = { 1: 'SITREP', 2: 'RENS', 3: 'ORDRE', 4: 'REQUÊTE', 5: 'URGENCE', 6: 'RÉPONSE', 7: 'MARSHAL', 9: 'CUSTOM' };
// Mêmes motifs que l'app (src/player/alerts.js)
const VIBRATIONS: Record<string, number[] | null> = {
  courte: [120], double: [120, 80, 120], longue: [500], triple: [80, 60, 80, 60, 80],
  morse: [100, 80, 300, 80, 100], pulsation: [200, 100, 200, 100, 200, 100, 200], aucune: null,
};
const URGENT_VIB = [600, 200, 600, 200, 600];

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.org',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const { id } = await req.json();
    if (!id) return json({ error: 'id manquant' }, 400);

    // Appelant (joueur anonyme connecté)
    const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user } } = await caller.auth.getUser();
    if (!user) return json({ error: 'non connecté' }, 401);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: msg } = await admin.from('messages').select('*').eq('id', id).maybeSingle();
    if (!msg) return json({ error: 'message inconnu' }, 404);
    const { data: sender } = await admin.from('players').select('user_id').eq('id', msg.sender_player_id).single();
    if (sender?.user_id !== user.id) return json({ error: 'pas votre message' }, 403);

    const { data: recipients } = await admin.rpc('message_recipients', { p_message: id });
    if (!recipients?.length) return json({ sent: 0 });
    const ids = recipients.map((r: { player_id: string }) => r.player_id);
    const { data: subs } = await admin.from('push_subscriptions').select('*').in('player_id', ids);
    if (!subs?.length) return json({ sent: 0 });

    // Libellés
    let dest = 'TOUS';
    if (msg.channel_id) {
      const { data: ch } = await admin.from('channels').select('name, type').eq('id', msg.channel_id).single();
      dest = ch?.type === 'faction' ? 'FACTION' : (ch?.name ?? '?').toUpperCase();
    } else if (msg.recipient_player_id) dest = 'vous';
    const urgent = msg.category === 5 || msg.priority === 'urgent';
    const cat = CATEGORIES[msg.category] ?? '';
    const callsignOf = Object.fromEntries(recipients.map((r: { player_id: string; callsign: string }) => [r.player_id, r.callsign]));

    let sent = 0;
    await Promise.all(subs.map(async (s) => {
      const cs = (callsignOf[s.player_id] ?? '').toUpperCase();
      const ping = msg.recipient_player_id === s.player_id || (cs && msg.text?.toUpperCase().includes(cs));
      const key = ping ? 'ping' : msg.channel_id ? `c:${msg.channel_id}` : 'ping';
      const conf = (s.alerts ?? {})[key] ?? {};
      const vib = urgent ? URGENT_VIB : VIBRATIONS[conf.vib ?? (ping ? 'double' : 'courte')] ?? null;
      if (!urgent && conf.son === 'aucun' && !vib) return; // canal muet sur ce téléphone
      const payload = JSON.stringify({
        title: `${urgent ? '⚠ ' : ''}${msg.sender_callsign} → ${dest}`,
        body: `${cat}${cat ? ' : ' : ''}${msg.text}`,
        tag: urgent ? `urgence-${msg.id}` : (msg.channel_id ? `c:${msg.channel_id}` : `d:${msg.sender_player_id}`),
        urgent,
        vibrate: vib,
        conv: msg.channel_id ? `c:${msg.channel_id}` : msg.recipient_player_id ? 'directs' : null,
      });
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: urgent ? 600 : 120, urgency: urgent ? 'high' : 'normal' },
        );
        sent++;
      } catch (e) {
        // Abonnement expiré ou révoqué : on le supprime
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id);
      }
    }));
    return json({ sent });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

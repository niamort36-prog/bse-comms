// Notifications Web Push : alertes même écran éteint (ou app fermée).
// Le téléphone s'abonne auprès de son navigateur (clé publique VAPID), puis enregistre
// l'abonnement dans Supabase avec ses réglages d'alerte par canal. Après chaque envoi,
// l'app de l'émetteur appelle la fonction serveur « notify » qui prévient les destinataires.
import { supabase } from '../lib/supabase.js';
import { getPrefs } from './prefs.js';

// Clé PUBLIQUE VAPID (la clé privée est uniquement dans les secrets Supabase).
export const VAPID_PUBLIC_KEY = 'BF8MbXUKWejFc4xSrPpUdB3_TYwk9uDX98OeBd8edcpvg0FmoSziROxm_vO1sF9rN0wKzFh_nCrFdJkmwM9M0c0';

// Identifiant (slug) de la fonction serveur dans Supabase, code : supabase/functions/notify/index.ts
// (créée depuis le tableau de bord, d'où ce nom ; le slug ne change pas si on la renomme).
const NOTIFY_FUNCTION = 'clever-service';

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !VAPID_PUBLIC_KEY.startsWith('__');

const b64ToBytes = (s) => {
  const b = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** 'on' | 'off' | 'denied' | 'unsupported' */
export async function pushState() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return (await currentSubscription()) && Notification.permission === 'granted' ? 'on' : 'off';
}

/** Réglages d'alerte transmis au serveur (vibration par canal, canaux muets). */
const alertsSnapshot = () => {
  const p = getPrefs();
  const out = { ...p.alerts };
  if (p.ping && typeof p.ping === 'object') out.ping = p.ping;
  return out;
};

async function save(sub, player) {
  const { endpoint, keys } = sub.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert({
    endpoint, p256dh: keys.p256dh, auth: keys.auth,
    player_id: player.playerId, game_id: player.gameId,
    alerts: alertsSnapshot(), updated_at: new Date().toISOString(),
  }, { onConflict: 'endpoint' });
  if (error) throw new Error(error.message);
}

/** Active les notifications (demande l'autorisation au premier appel). */
export async function enablePush(player) {
  if (!pushSupported()) throw new Error('Notifications non prises en charge par ce navigateur.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Autorisation refusée : réactivez les notifications du site dans le navigateur.');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) });
  await save(sub, player);
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}

/** Renvoie les réglages d'alerte au serveur (après un changement de sonnerie / vibration). */
export async function syncPush(player) {
  try {
    if (!pushSupported() || Notification.permission !== 'granted') return;
    const sub = await currentSubscription();
    if (sub) await save(sub, player);
  } catch { /* hors ligne : resynchronisé au prochain lancement */ }
}

/** Demande au serveur de prévenir les destinataires d'un message (sans attendre). */
export function notifyRecipients(id) {
  if (VAPID_PUBLIC_KEY.startsWith('__')) return; // notifications pas encore configurées
  supabase.functions.invoke(NOTIFY_FUNCTION, { body: { id } }).catch(() => {});
}

-- Notifications Web Push (alertes écran éteint).
-- Chaque téléphone abonné enregistre ici son abonnement push et ses réglages d'alerte
-- (vibration par canal). La fonction serveur « notify » (service_role) lit cette table
-- pour prévenir les destinataires d'un nouveau message.

create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  player_id  uuid not null references public.players(id) on delete cascade,
  game_id    uuid not null references public.games(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  alerts     jsonb not null default '{}',   -- { "c:<canal>": {son, vib}, "ping": {son, vib} }
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_player on public.push_subscriptions(player_id);

alter table public.push_subscriptions enable row level security;

-- Le joueur gère uniquement ses propres abonnements (dans une partie où il est inscrit)
drop policy if exists push_own on public.push_subscriptions;
create policy push_own on public.push_subscriptions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and player_id = (public.my_player(game_id)).id);

-- Joueurs qui doivent recevoir un message (hors émetteur, hors expulsés).
-- Mêmes règles que la lecture (RLS messages_read). Réservée au service_role.
create or replace function public.message_recipients(p_message uuid)
returns table (player_id uuid, callsign text)
language sql stable security definer set search_path = public as $$
  with m as (select * from messages where id = p_message),
       c as (select ch.* from channels ch join m on ch.id = m.channel_id)
  select p.id, p.callsign
  from players p, m
  where p.game_id = m.game_id and not p.kicked and p.id <> m.sender_player_id
    and (
      -- message direct
      p.id = m.recipient_player_id
      -- urgence générale : toute la partie
      or (m.channel_id is null and m.recipient_player_id is null and m.category = 5)
      -- l'ORGA voit tous les canaux et toutes les urgences
      or (m.channel_id is not null and p.role = 'orga')
      -- canal de sa faction
      or exists (
        select 1 from c
        where c.faction_id = p.faction_id
          and (c.type = 'faction'
               or (c.type = 'squad' and c.squad_id = p.squad_id)
               or exists (select 1 from channel_members cm
                          where cm.channel_id = c.id
                            and (cm.player_id = p.id or cm.squad_id = p.squad_id)))
      )
    )
$$;
revoke all on function public.message_recipients(uuid) from public, anon, authenticated;
grant execute on function public.message_recipients(uuid) to service_role;

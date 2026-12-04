-- Canal MARSHAL : un par partie, commun à TOUTES les factions (+ ORGA).
-- Reçoit les urgences « Besoin d'un marshal » et « Problème matériel HRP » (catégorie 7),
-- sans alerte rouge ni copie dans les autres canaux.

-- 1. Type de canal « marshal » (sans faction, comme ORGA), un seul par partie
do $$
declare c text;
begin
  for c in select conname from pg_constraint
    where conrelid = 'public.channels'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%''orga''%'          -- liste des types, et (type = 'orga') = (faction_id is null)
      and pg_get_constraintdef(oid) not like '%squad_id%'
  loop
    execute format('alter table public.channels drop constraint %I', c);
  end loop;
end $$;
alter table public.channels add constraint channels_type_check
  check (type in ('faction', 'squad', 'extra', 'orga', 'marshal'));
alter table public.channels add constraint channels_faction_check
  check ((type in ('orga', 'marshal')) = (faction_id is null));
create unique index if not exists channels_one_marshal_per_game on public.channels(game_id) where type = 'marshal';

-- 2. Canal MARSHAL pour les parties existantes
insert into public.channels (game_id, type, name, sort)
select g.id, 'marshal', 'MARSHAL', 0 from public.games g
where not exists (select 1 from public.channels c where c.game_id = g.id and c.type = 'marshal');

-- 3. Accès : tout joueur (non expulsé) de la partie lit et écrit dans le canal MARSHAL
create or replace function public.can_access_channel(p_channel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from channels c
    join players p on p.game_id = c.game_id and p.user_id = auth.uid() and not p.kicked
    where c.id = p_channel
      and (
        p.role = 'orga'                                         -- l'ORGA voit tout
        or c.type = 'marshal'                                   -- canal commun à toutes les factions
        or (
          c.faction_id = p.faction_id                           -- jamais hors de sa faction
          and (
            c.type = 'faction'
            or (c.type = 'squad' and c.squad_id = p.squad_id)
            or exists (select 1 from channel_members m
                       where m.channel_id = c.id
                         and (m.player_id = p.id or m.squad_id = p.squad_id))
          )
        )
      )
  )
$$;

-- 4. Notifications : destinataires d'un message du canal MARSHAL = toute la partie
create or replace function public.message_recipients(p_message uuid)
returns table (player_id uuid, callsign text)
language sql stable security definer set search_path = public as $$
  with m as (select * from messages where id = p_message),
       c as (select ch.* from channels ch join m on ch.id = m.channel_id)
  select p.id, p.callsign
  from players p, m
  where p.game_id = m.game_id and not p.kicked and p.id <> m.sender_player_id
    and (
      p.id = m.recipient_player_id
      or (m.channel_id is null and m.recipient_player_id is null and m.category = 5)
      or (m.channel_id is not null and p.role = 'orga')
      or exists (select 1 from c where c.type = 'marshal')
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

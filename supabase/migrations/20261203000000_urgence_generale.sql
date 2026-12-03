-- URGENCE générale : le bouton Urgence diffuse à TOUTE la partie (toutes factions + ORGA).
-- Un tel message n'a ni canal ni destinataire (channel_id et recipient_player_id nuls),
-- et c'est réservé à la catégorie 5 (sécurité réelle, HRP).

-- 1. Contrainte : canal XOR destinataire, sauf urgence générale (les deux nuls)
do $$
declare c text;
begin
  select conname into c from pg_constraint
  where conrelid = 'public.messages'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%channel_id IS NULL%recipient_player_id IS NULL%';
  if c is not null then execute format('alter table public.messages drop constraint %I', c); end if;
end $$;

alter table public.messages add constraint messages_target_check check (
  ((channel_id is null) <> (recipient_player_id is null))
  or (channel_id is null and recipient_player_id is null and category = 5)
);

-- 2. Lecture : tout joueur de la partie (non expulsé) lit les urgences générales
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select
  using (
    public.is_game_owner(game_id)
    or public.is_game_orga(game_id)
    or (channel_id is not null and public.can_access_channel(channel_id))
    or sender_player_id    = (public.my_player(game_id)).id
    or recipient_player_id = (public.my_player(game_id)).id
    or (channel_id is null and recipient_player_id is null and category = 5
        and (public.my_player(game_id)).id is not null)
  );

-- 3. Écriture : tout joueur peut émettre une urgence générale
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert
  with check (
    sender_player_id = (public.my_player(game_id)).id
    and faction_id is not distinct from (public.my_player(game_id)).faction_id
    and (
      (channel_id is not null and public.can_access_channel(channel_id))
      or (channel_id is not null and category = 5
          and public.is_orga_channel(channel_id, game_id))
      or (channel_id is null and recipient_player_id is null and category = 5)
      or (recipient_player_id is not null and exists (
            select 1 from public.players r
            where r.id = recipient_player_id and r.game_id = messages.game_id
              and not r.kicked
              and (r.faction_id = (public.my_player(messages.game_id)).faction_id
                   or public.is_game_orga(messages.game_id))))
    )
  );

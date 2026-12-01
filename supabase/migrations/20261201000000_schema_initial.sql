-- =====================================================================
-- BSE COMMS — schéma initial (phase 0)
-- Tables, fonctions d'aide, Row Level Security, RPC join_game, Realtime.
-- Principe : un joueur ne voit QUE sa faction ; l'ORGA voit toute sa
-- partie ; l'organisateur (admin) gère uniquement les parties qu'il a créées.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- Parties
create table public.games (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null,
  game_date    date,
  description  text,
  status       text not null default 'preparation'
               check (status in ('preparation', 'en_cours', 'terminee')),
  archived     boolean not null default false,
  grid_cols    text not null default 'ABCDEFGH',   -- lettres utilisées (colonnes)
  grid_rows    smallint not null default 8 check (grid_rows between 1 and 26),
  created_at   timestamptz not null default now()
);

-- Factions (nombre libre par partie)
create table public.factions (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games(id) on delete cascade,
  name       text not null,
  color      text not null default '#888888',
  callsign   text,                                  -- indicatif de commandement (ex. ZULU)
  sort       smallint not null default 0,
  created_at timestamptz not null default now()
);

-- Escouades (Alpha, Bravo…) d'une faction
create table public.squads (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games(id) on delete cascade,
  faction_id uuid not null references public.factions(id) on delete cascade,
  name       text not null,
  sort       smallint not null default 0
);

-- Canaux. Les messages directs n'ont pas de canal (messages.recipient_player_id).
--   faction : toute la faction (accès implicite)
--   squad   : membres de l'escouade squad_id (accès implicite)
--   extra   : canal supplémentaire (accès via channel_members)
--   orga    : canal global ORGA, hors faction (faction_id null)
create table public.channels (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games(id) on delete cascade,
  faction_id uuid references public.factions(id) on delete cascade,
  squad_id   uuid references public.squads(id) on delete cascade,
  type       text not null check (type in ('faction', 'squad', 'extra', 'orga')),
  name       text not null,
  sort       smallint not null default 0,
  check ((type = 'orga') = (faction_id is null)),
  check ((type = 'squad') = (squad_id is not null))
);
create unique index channels_one_orga_per_game on public.channels(game_id) where type = 'orga';
create unique index channels_one_faction_channel on public.channels(faction_id) where type = 'faction';

-- Codes de connexion (QR). Table séparée : seuls les admins la lisent,
-- un joueur ne doit jamais voir le code d'une autre faction.
-- faction_id null = QR ORGA de la partie.
create table public.join_codes (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games(id) on delete cascade,
  faction_id uuid references public.factions(id) on delete cascade,
  code       text not null unique,
  lora_key   text,                                  -- clé du canal Meshtastic (phase 6)
  revoked    boolean not null default false,
  created_at timestamptz not null default now()
);

-- Joueurs (un par utilisateur anonyme et par partie)
create table public.players (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  faction_id uuid references public.factions(id) on delete cascade,  -- null pour l'ORGA
  squad_id   uuid references public.squads(id) on delete set null,
  callsign   text not null,
  role       text not null default 'joueur' check (role in ('joueur', 'orga')),
  kicked     boolean not null default false,
  last_seen  timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (game_id, user_id),
  check ((role = 'orga') or (faction_id is not null))
);

-- Accès supplémentaires aux canaux (joueur OU escouade entière ↔ canal)
create table public.channel_members (
  id         uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  player_id  uuid references public.players(id) on delete cascade,
  squad_id   uuid references public.squads(id) on delete cascade,
  check ((player_id is null) <> (squad_id is null)),
  unique (channel_id, player_id),
  unique (channel_id, squad_id)
);

-- Vocabulaire Custom de la partie (admin uniquement)
create table public.game_library (
  id          uuid primary key default gen_random_uuid(),
  game_id     uuid not null references public.games(id) on delete cascade,
  type        text not null check (type in ('lieu', 'objectif', 'vip', 'objet')),
  num         smallint not null,                    -- n stable → code L<n>, B<n>, V<n>, O<n>
  label       text not null,                        -- libellé court (bouton)
  text        text not null,                        -- texte inséré dans le message
  grid        text,                                 -- référence de grille optionnelle (B3)
  faction_ids uuid[],                               -- null = visible par toutes les factions
  branches    text[],                               -- null = branches par défaut du type
  created_at  timestamptz not null default now(),
  unique (game_id, type, num)
);

-- Messages. id fourni par le client (anti-doublon file hors ligne / LoRa).
create table public.messages (
  id                  uuid primary key default gen_random_uuid(),
  game_id             uuid not null references public.games(id) on delete cascade,
  faction_id          uuid references public.factions(id) on delete cascade, -- faction de l'émetteur
  channel_id          uuid references public.channels(id) on delete cascade,
  recipient_player_id uuid references public.players(id) on delete cascade,  -- message direct
  sender_player_id    uuid not null references public.players(id) on delete cascade,
  sender_callsign     text not null,
  category            smallint,                     -- 1 SITREP … 5 URGENCE, 9 CUSTOM
  code                text,                         -- ex. 1-2-1-L03-4-1
  segments            jsonb not null default '[]',
  text                text not null,
  certainty           text check (certainty in ('vu', 'entendu', 'suppose', 'rapporte')),
  priority            text not null default 'normal' check (priority in ('normal', 'urgent')),
  grid                text,
  reply_to            uuid references public.messages(id) on delete set null,
  client_created_at   timestamptz,                  -- heure de composition (file hors ligne)
  created_at          timestamptz not null default now(), -- heure serveur (fait foi)
  acked_by            uuid references public.players(id) on delete set null,
  acked_at            timestamptz,
  check ((channel_id is null) <> (recipient_player_id is null))
);
create index messages_game_created on public.messages(game_id, created_at);
create index messages_channel on public.messages(channel_id, created_at);
create index messages_recipient on public.messages(recipient_player_id, created_at);

-- ---------------------------------------------------------------------
-- 2. FONCTIONS D'AIDE (security definer : évitent la récursion RLS)
-- ---------------------------------------------------------------------

-- L'utilisateur courant est-il un organisateur authentifié (non anonyme) ?
create or replace function public.is_organizer()
returns boolean language sql stable as $$
  select auth.uid() is not null
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
$$;

create or replace function public.is_game_owner(p_game uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from games where id = p_game and owner_id = auth.uid())
$$;

-- Fiche joueur de l'utilisateur courant dans une partie (null si absent ou expulsé)
create or replace function public.my_player(p_game uuid)
returns public.players language sql stable security definer set search_path = public as $$
  select * from players
  where game_id = p_game and user_id = auth.uid() and not kicked
  limit 1
$$;

create or replace function public.is_game_orga(p_game uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from players
                 where game_id = p_game and user_id = auth.uid()
                   and role = 'orga' and not kicked)
$$;

-- L'utilisateur courant peut-il lire/écrire dans ce canal ?
create or replace function public.can_access_channel(p_channel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from channels c
    join players p on p.game_id = c.game_id and p.user_id = auth.uid() and not p.kicked
    where c.id = p_channel
      and (
        p.role = 'orga'                                         -- l'ORGA voit tout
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

-- Le canal est-il le canal ORGA de cette partie ? (cible autorisée des URGENCES)
create or replace function public.is_orga_channel(p_channel uuid, p_game uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from channels where id = p_channel and game_id = p_game and type = 'orga')
$$;

-- Génère un code de connexion de 8 caractères (sans caractères ambigus)
create or replace function public.gen_join_code()
returns text language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := gen_random_bytes(8);
  result text := '';
begin
  for i in 0..7 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return result;
end $$;

-- ---------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.games           enable row level security;
alter table public.factions        enable row level security;
alter table public.squads          enable row level security;
alter table public.channels        enable row level security;
alter table public.join_codes      enable row level security;
alter table public.players         enable row level security;
alter table public.channel_members enable row level security;
alter table public.game_library    enable row level security;
alter table public.messages        enable row level security;

-- games : l'organisateur gère ses parties ; joueurs et ORGA lisent la leur
create policy games_owner_all on public.games for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and public.is_organizer());
create policy games_player_read on public.games for select
  using ((public.my_player(id)).id is not null);

-- factions : admin tout ; ORGA toutes ; joueur uniquement la sienne
create policy factions_owner_all on public.factions for all
  using (public.is_game_owner(game_id)) with check (public.is_game_owner(game_id));
create policy factions_player_read on public.factions for select
  using (public.is_game_orga(game_id) or id = (public.my_player(game_id)).faction_id);

-- squads : idem factions
create policy squads_owner_all on public.squads for all
  using (public.is_game_owner(game_id)) with check (public.is_game_owner(game_id));
create policy squads_player_read on public.squads for select
  using (public.is_game_orga(game_id) or faction_id = (public.my_player(game_id)).faction_id);

-- channels : admin tout ; joueur uniquement ses canaux accessibles
create policy channels_owner_all on public.channels for all
  using (public.is_game_owner(game_id)) with check (public.is_game_owner(game_id));
create policy channels_player_read on public.channels for select
  using (public.can_access_channel(id));

-- join_codes : admin uniquement (lecture des codes via preview_join/join_game)
create policy join_codes_owner_all on public.join_codes for all
  using (public.is_game_owner(game_id)) with check (public.is_game_owner(game_id));

-- players : admin tout (dont expulsion) ; ORGA voit tous ; joueur voit sa faction.
-- Pas d'insertion directe : passer par join_game().
create policy players_owner_all on public.players for all
  using (public.is_game_owner(game_id)) with check (public.is_game_owner(game_id));
create policy players_read on public.players for select
  using (
    user_id = auth.uid()
    or public.is_game_orga(game_id)
    or faction_id = (public.my_player(game_id)).faction_id
  );

-- channel_members : admin tout ; lecture pour qui a accès au canal
create policy channel_members_owner_all on public.channel_members for all
  using (exists (select 1 from public.channels c where c.id = channel_id and public.is_game_owner(c.game_id)))
  with check (exists (select 1 from public.channels c where c.id = channel_id and public.is_game_owner(c.game_id)));
create policy channel_members_read on public.channel_members for select
  using (public.can_access_channel(channel_id));

-- game_library : écriture admin ; lecture filtrée par faction (ORGA : tout)
create policy library_owner_all on public.game_library for all
  using (public.is_game_owner(game_id)) with check (public.is_game_owner(game_id));
create policy library_player_read on public.game_library for select
  using (
    public.is_game_orga(game_id)
    or (
      (public.my_player(game_id)).id is not null
      and (faction_ids is null or (public.my_player(game_id)).faction_id = any (faction_ids))
    )
  );

-- messages : lecture
create policy messages_read on public.messages for select
  using (
    public.is_game_owner(game_id)
    or public.is_game_orga(game_id)
    or (channel_id is not null and public.can_access_channel(channel_id))
    or sender_player_id    = (public.my_player(game_id)).id
    or recipient_player_id = (public.my_player(game_id)).id
  );

-- messages : écriture (uniquement en son nom, uniquement dans sa faction,
-- sauf URGENCE → canal ORGA autorisé)
create policy messages_insert on public.messages for insert
  with check (
    sender_player_id = (public.my_player(game_id)).id
    and faction_id is not distinct from (public.my_player(game_id)).faction_id
    and (
      (channel_id is not null and public.can_access_channel(channel_id))
      or (channel_id is not null and category = 5
          and public.is_orga_channel(channel_id, game_id))
      or (recipient_player_id is not null and exists (
            select 1 from public.players r
            where r.id = recipient_player_id and r.game_id = messages.game_id
              and not r.kicked
              and (r.faction_id = (public.my_player(messages.game_id)).faction_id
                   or public.is_game_orga(messages.game_id))))
    )
  );

-- messages : acquittement des URGENCES par l'ORGA ou l'admin
create policy messages_ack on public.messages for update
  using (public.is_game_owner(game_id) or public.is_game_orga(game_id))
  with check (public.is_game_owner(game_id) or public.is_game_orga(game_id));

-- L'heure serveur fait foi, et seuls les champs d'acquittement sont modifiables.
create or replace function public.messages_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.acked_by := null;
    new.acked_at := null;
    if new.category = 5 then new.priority := 'urgent'; end if;
  elsif tg_op = 'UPDATE' then
    if (new.text, new.code, new.channel_id, new.recipient_player_id, new.sender_player_id, new.created_at)
       is distinct from
       (old.text, old.code, old.channel_id, old.recipient_player_id, old.sender_player_id, old.created_at) then
      raise exception 'Un message envoyé ne peut pas être modifié';
    end if;
  end if;
  return new;
end $$;
create trigger messages_guard before insert or update on public.messages
  for each row execute function public.messages_guard();

-- ---------------------------------------------------------------------
-- 4. RPC
-- ---------------------------------------------------------------------

-- Test de liaison (phase 0)
create or replace function public.ping()
returns text language sql stable as $$ select 'pong'::text $$;
grant execute on function public.ping() to anon, authenticated;

-- Aperçu d'un code QR avant inscription : nom de partie, faction, escouades.
create or replace function public.preview_join(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  jc join_codes;
begin
  select * into jc from join_codes where code = upper(trim(p_code)) and not revoked;
  if not found then return null; end if;
  return jsonb_build_object(
    'game',    (select jsonb_build_object('id', g.id, 'name', g.name, 'status', g.status)
                from games g where g.id = jc.game_id),
    'role',    case when jc.faction_id is null then 'orga' else 'joueur' end,
    'faction', (select jsonb_build_object('id', f.id, 'name', f.name, 'color', f.color, 'callsign', f.callsign)
                from factions f where f.id = jc.faction_id),
    'squads',  coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by s.sort, s.name)
                from squads s where s.faction_id = jc.faction_id), '[]'::jsonb)
  );
end $$;
grant execute on function public.preview_join(text) to authenticated;

-- Inscription d'un joueur (utilisateur anonyme) via le code du QR.
-- Ré-appelable : met à jour indicatif / escouade si déjà inscrit.
create or replace function public.join_game(p_code text, p_callsign text, p_squad_id uuid default null)
returns public.players language plpgsql volatile security definer set search_path = public as $$
declare
  jc join_codes;
  v_role text;
  result players;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  if coalesce(trim(p_callsign), '') = '' then raise exception 'Indicatif obligatoire'; end if;

  select * into jc from join_codes where code = upper(trim(p_code)) and not revoked;
  if not found then raise exception 'Code de connexion invalide ou révoqué'; end if;

  v_role := case when jc.faction_id is null then 'orga' else 'joueur' end;

  -- L'escouade doit appartenir à la faction du QR
  if p_squad_id is not null and not exists
     (select 1 from squads where id = p_squad_id and faction_id = jc.faction_id) then
    raise exception 'Escouade invalide pour cette faction';
  end if;

  if exists (select 1 from players where game_id = jc.game_id and user_id = auth.uid() and kicked) then
    raise exception 'Vous avez été exclu de cette partie';
  end if;

  insert into players (game_id, user_id, faction_id, squad_id, callsign, role)
  values (jc.game_id, auth.uid(), jc.faction_id, p_squad_id, upper(trim(p_callsign)), v_role)
  on conflict (game_id, user_id) do update
    set faction_id = excluded.faction_id,
        squad_id   = excluded.squad_id,
        callsign   = excluded.callsign,
        role       = excluded.role,
        last_seen  = now()
  returning * into result;
  return result;
end $$;
grant execute on function public.join_game(text, text, uuid) to authenticated;

-- Signal de présence (liste des joueurs connectés côté admin)
create or replace function public.touch_player(p_game uuid)
returns void language sql volatile security definer set search_path = public as $$
  update players set last_seen = now()
  where game_id = p_game and user_id = auth.uid() and not kicked
$$;
grant execute on function public.touch_player(uuid) to authenticated;

-- Code généré automatiquement à la création d'un QR par l'admin
alter table public.join_codes alter column code set default public.gen_join_code();

-- ---------------------------------------------------------------------
-- 5. REALTIME : diffusion des messages (la RLS s'applique aux abonnés)
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.players;

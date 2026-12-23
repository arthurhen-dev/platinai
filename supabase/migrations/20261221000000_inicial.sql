-- Platify: esquema inicial
-- Regras gerais:
--   * O catálogo (jogos, conquistas, guias) é lido por usuários autenticados e escrito só pelo servidor.
--   * O progresso vindo da Steam é escrito só pelo servidor (service_role), nunca pelo usuário.
--   * O que é pessoal (jornada, listas, metas, preferências) só é visível e editável pelo dono.

-- ───────────────────────────── Usuários ─────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  steam_id text not null unique check (steam_id ~ '^7656119[0-9]{10}$'),
  persona_name text not null default 'Jogador',
  avatar_url text,
  profile_url text,
  profile_public boolean,
  library_public boolean,
  library_synced_at timestamptz,
  achievements_synced_at timestamptz,
  sync_locked_until timestamptz,
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  library_view text not null default 'grid' check (library_view in ('grid', 'list')),
  library_sort text not null default 'recent'
    check (library_sort in ('recent', 'playtime', 'percent_desc', 'percent_asc', 'name')),
  reveal_hidden boolean not null default false,
  celebrations boolean not null default true,
  auto_sync boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ───────────────────────────── Catálogo ─────────────────────────────

create table public.games (
  app_id integer primary key,
  name text not null,
  icon_url text,
  cover_url text,
  header_url text,
  hero_url text,
  schema_synced_at timestamptz,
  rarity_synced_at timestamptz,
  art_synced_at timestamptz,
  community_guides jsonb,
  community_guides_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.achievements (
  app_id integer not null references public.games (app_id) on delete cascade,
  api_name text not null,
  display_name text not null,
  description text,
  hidden boolean not null default false,
  icon_url text,
  icon_gray_url text,
  global_percent numeric(6, 3),
  position integer not null default 0,
  primary key (app_id, api_name)
);

-- Informações curadas. A fonte é obrigatória: sem link, não entra.
create table public.achievement_facts (
  app_id integer not null,
  api_name text not null,
  missable boolean,
  online boolean,
  category text check (category in ('story', 'side', 'collectible', 'challenge', 'misc', 'online', 'final')),
  difficulty smallint check (difficulty between 1 and 5),
  est_minutes integer check (est_minutes > 0),
  note text,
  source_url text not null check (source_url ~ '^https://'),
  updated_at timestamptz not null default now(),
  primary key (app_id, api_name),
  foreign key (app_id, api_name) references public.achievements (app_id, api_name) on delete cascade
);

create table public.guides (
  id uuid primary key default gen_random_uuid(),
  app_id integer not null,
  api_name text not null,
  status text not null default 'ai_draft' check (status in ('verified', 'ai_draft')),
  objective text not null,
  strategy text,
  steps text[] not null default '{}',
  tips text[] not null default '{}',
  pitfalls text[] not null default '{}',
  warnings text[] not null default '{}',
  difficulty smallint check (difficulty between 1 and 5),
  est_minutes integer check (est_minutes > 0),
  missable boolean,
  online boolean,
  sources jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (app_id, api_name),
  -- Todo guia precisa citar ao menos uma fonte.
  constraint guides_need_sources check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) > 0),
  foreign key (app_id, api_name) references public.achievements (app_id, api_name) on delete cascade
);

-- Guia de 100% do jogo inteiro, em etapas.
-- stages: [{title, body, achievements: [api_name], warnings: [texto]}]
create table public.platinum_guides (
  app_id integer primary key references public.games (app_id) on delete cascade,
  status text not null default 'ai_draft' check (status in ('verified', 'ai_draft')),
  summary text not null,
  playthroughs smallint check (playthroughs between 1 and 20),
  est_hours integer check (est_hours > 0),
  stages jsonb not null,
  sources jsonb not null,
  updated_at timestamptz not null default now(),
  constraint platinum_guides_need_sources check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) > 0)
);

-- ─────────────────────── Progresso vindo da Steam ───────────────────

create table public.user_games (
  user_id uuid not null references public.profiles (id) on delete cascade,
  app_id integer not null references public.games (app_id) on delete cascade,
  owned boolean not null default true,
  playtime_minutes integer not null default 0,
  playtime_2weeks integer not null default 0,
  last_played_at timestamptz,
  -- pending: ainda não lido | ok | none: o jogo não tem conquistas na Steam
  -- private: a Steam recusou por privacidade | error: falha temporária
  ach_status text not null default 'pending' check (ach_status in ('pending', 'ok', 'none', 'private', 'error')),
  sync_pending boolean not null default true,
  synced_at timestamptz,
  unlocked_count integer not null default 0,
  total_count integer not null default 0,
  completed_at timestamptz,
  celebrated_at timestamptz,
  favorite boolean not null default false,
  pinned boolean not null default false,
  primary key (user_id, app_id)
);
create index user_games_sync_queue on public.user_games (user_id, last_played_at desc) where sync_pending;

create table public.user_achievements (
  user_id uuid not null,
  app_id integer not null,
  api_name text not null,
  unlocked_at timestamptz,
  primary key (user_id, app_id, api_name),
  foreign key (user_id, app_id) references public.user_games (user_id, app_id) on delete cascade,
  foreign key (app_id, api_name) references public.achievements (app_id, api_name) on delete cascade
);
create index user_achievements_timeline on public.user_achievements (user_id, unlocked_at desc);

-- ─────────────────────────── Dados pessoais ─────────────────────────

create table public.journey_games (
  user_id uuid not null,
  app_id integer not null,
  priority smallint not null default 2 check (priority between 1 and 3),
  position integer not null default 0,
  target_date date,
  added_at timestamptz not null default now(),
  archived_at timestamptz,
  primary key (user_id, app_id),
  foreign key (user_id, app_id) references public.user_games (user_id, app_id) on delete cascade
);

-- Objetivos e classificação feita pelo próprio usuário.
create table public.achievement_marks (
  user_id uuid not null,
  app_id integer not null,
  api_name text not null,
  is_goal boolean not null default false,
  category text check (category in ('story', 'side', 'collectible', 'challenge', 'misc', 'online', 'final')),
  missable boolean,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_id, api_name),
  foreign key (user_id, app_id) references public.user_games (user_id, app_id) on delete cascade,
  foreign key (app_id, api_name) references public.achievements (app_id, api_name) on delete cascade
);

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  app_id integer not null,
  api_name text not null,
  body text not null check (char_length(body) between 1 and 500),
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (user_id, app_id) references public.user_games (user_id, app_id) on delete cascade,
  foreign key (app_id, api_name) references public.achievements (app_id, api_name) on delete cascade
);
create index checklist_items_owner on public.checklist_items (user_id, app_id, api_name, position);

create table public.completion_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('achievements', 'games')),
  target integer not null check (target between 1 and 1000000),
  baseline integer not null default 0,
  deadline date,
  created_at timestamptz not null default now()
);
create index completion_goals_owner on public.completion_goals (user_id, created_at);

create table public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  app_id integer references public.games (app_id) on delete set null,
  role text not null check (role in ('user', 'assistant')),
  engine text check (engine in ('local', 'ai')),
  body text not null check (char_length(body) <= 20000),
  created_at timestamptz not null default clock_timestamp()
);
create index assistant_messages_owner on public.assistant_messages (user_id, created_at);

create table public.ai_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default current_date,
  used integer not null default 0,
  primary key (user_id, day)
);

-- ───────────────────────── Segurança (RLS) ──────────────────────────

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','user_preferences','games','achievements','achievement_facts','guides','platinum_guides','user_games',
    'user_achievements','journey_games','achievement_marks','checklist_items','completion_goals',
    'assistant_messages','ai_usage'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Catálogo: leitura para quem entrou
grant select on public.games, public.achievements, public.achievement_facts, public.guides,
  public.platinum_guides to authenticated;
create policy "catalogo legivel" on public.games for select to authenticated using (true);
create policy "catalogo legivel" on public.achievements for select to authenticated using (true);
create policy "catalogo legivel" on public.achievement_facts for select to authenticated using (true);
create policy "catalogo legivel" on public.guides for select to authenticated using (true);
create policy "catalogo legivel" on public.platinum_guides for select to authenticated using (true);

-- Perfil e progresso: o dono lê; só o servidor escreve
grant select on public.profiles, public.user_games, public.user_achievements, public.ai_usage to authenticated;
create policy "dono le" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "dono le" on public.user_games for select to authenticated using (user_id = (select auth.uid()));
create policy "dono le" on public.user_achievements for select to authenticated using (user_id = (select auth.uid()));
create policy "dono le" on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

-- Em user_games o dono altera apenas estas três colunas
grant update (favorite, pinned, celebrated_at) on public.user_games to authenticated;
create policy "dono personaliza" on public.user_games for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Dados pessoais: controle total do dono
do $$
declare t text;
begin
  foreach t in array array[
    'user_preferences','journey_games','achievement_marks','checklist_items','completion_goals','assistant_messages'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "dono controla" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ───────────────────── Leituras agregadas (como o usuário) ──────────

create view public.unlock_feed with (security_invoker = true) as
  select ua.user_id, ua.app_id, ua.api_name, ua.unlocked_at,
         a.display_name, a.icon_url, a.global_percent, g.name as game_name
  from public.user_achievements ua
  join public.achievements a using (app_id, api_name)
  join public.games g on g.app_id = ua.app_id;
revoke all on public.unlock_feed from anon, authenticated;
grant select on public.unlock_feed to authenticated, service_role;

create function public.unlocks_by_month()
returns table (month text, total bigint)
language sql stable security invoker set search_path = '' as $$
  select to_char(date_trunc('month', unlocked_at at time zone 'UTC'), 'YYYY-MM'), count(*)
  from public.user_achievements
  where user_id = (select auth.uid()) and unlocked_at is not null
  group by 1 order by 1
$$;

create function public.unlocks_by_rarity()
returns table (bucket integer, total bigint)
language sql stable security invoker set search_path = '' as $$
  select case when a.global_percent < 5 then 0 when a.global_percent < 10 then 1
              when a.global_percent < 25 then 2 when a.global_percent < 50 then 3 else 4 end, count(*)
  from public.user_achievements ua
  join public.achievements a using (app_id, api_name)
  where ua.user_id = (select auth.uid()) and a.global_percent is not null
  group by 1 order by 1
$$;

-- ─────────────── Funções do servidor (somente service_role) ─────────

-- Trava de sincronização: evita duas sincronizações da mesma conta em paralelo.
create function public.try_sync_lock(p_user uuid, p_seconds integer)
returns boolean language sql volatile security invoker set search_path = '' as $$
  with got as (
    update public.profiles set sync_locked_until = now() + make_interval(secs => p_seconds)
    where id = p_user and (sync_locked_until is null or sync_locked_until < now())
    returning 1
  ) select exists (select 1 from got)
$$;

-- Importa a biblioteca e decide quais jogos precisam reler as conquistas.
-- p_games: [{app_id,name,icon_url,playtime,playtime_2weeks,last_played,has_stats}]
create function public.import_library(p_user uuid, p_games jsonb, p_full boolean)
returns integer language plpgsql volatile security invoker set search_path = '' as $$
declare v_pending integer;
begin
  create temp table _lib on commit drop as
    select distinct on (app_id) * from jsonb_to_recordset(p_games) as x(
      app_id integer, name text, icon_url text, playtime integer, playtime_2weeks integer,
      last_played timestamptz, has_stats boolean);

  insert into public.games as g (app_id, name, icon_url)
    select app_id, name, icon_url from pg_temp._lib
  on conflict (app_id) do update
    set name = excluded.name, icon_url = coalesce(excluded.icon_url, g.icon_url);

  insert into public.user_games as ug
    (user_id, app_id, playtime_minutes, playtime_2weeks, last_played_at, ach_status, sync_pending)
    select p_user, app_id, coalesce(playtime, 0), coalesce(playtime_2weeks, 0), last_played,
           case when has_stats then 'pending' else 'none' end, has_stats
    from pg_temp._lib
  on conflict (user_id, app_id) do update set
    owned = true,
    playtime_minutes = excluded.playtime_minutes,
    playtime_2weeks = excluded.playtime_2weeks,
    last_played_at = coalesce(excluded.last_played_at, ug.last_played_at),
    ach_status = case when excluded.ach_status = 'none' then 'none'
                      when ug.ach_status = 'none' then 'pending' else ug.ach_status end,
    sync_pending = excluded.sync_pending and (
      p_full or ug.sync_pending or ug.synced_at is null
      or ug.ach_status in ('none', 'private', 'error', 'pending')
      or ug.playtime_minutes is distinct from excluded.playtime_minutes
      or (excluded.last_played_at is not null and excluded.last_played_at is distinct from ug.last_played_at)
      or ug.synced_at < now() - interval '7 days');

  -- Jogos que saíram da biblioteca são ocultados, sem apagar as anotações do usuário.
  update public.user_games ug set owned = false, sync_pending = false
    where ug.user_id = p_user and not exists (select 1 from pg_temp._lib l where l.app_id = ug.app_id);

  update public.profiles set library_synced_at = now(), library_public = true where id = p_user;

  select count(*) into v_pending from public.user_games where user_id = p_user and sync_pending;
  drop table pg_temp._lib;
  return v_pending;
end $$;

-- Grava o esquema de conquistas de um jogo de forma atômica.
create function public.save_schema(p_app integer, p_items jsonb)
returns void language plpgsql volatile security invoker set search_path = '' as $$
begin
  if jsonb_array_length(p_items) > 0 then
    insert into public.achievements as a
      (app_id, api_name, display_name, description, hidden, icon_url, icon_gray_url, position)
      select p_app, x.api_name, x.display_name, nullif(x.description, ''), coalesce(x.hidden, false),
             x.icon_url, x.icon_gray_url, coalesce(x.position, 0)
      from jsonb_to_recordset(p_items) as x(api_name text, display_name text, description text,
        hidden boolean, icon_url text, icon_gray_url text, position integer)
    on conflict (app_id, api_name) do update set
      display_name = excluded.display_name,
      description = coalesce(excluded.description, a.description),
      hidden = excluded.hidden, icon_url = excluded.icon_url,
      icon_gray_url = excluded.icon_gray_url, position = excluded.position;
    delete from public.achievements a where a.app_id = p_app and not exists (
      select 1 from jsonb_array_elements(p_items) e where e ->> 'api_name' = a.api_name);
  end if;
  update public.games set schema_synced_at = now() where app_id = p_app;
end $$;

create function public.save_rarity(p_app integer, p_items jsonb)
returns void language sql volatile security invoker set search_path = '' as $$
  update public.achievements a set global_percent = x.percent
    from jsonb_to_recordset(p_items) as x(name text, percent numeric)
    where a.app_id = p_app and a.api_name = x.name;
  update public.games set rarity_synced_at = now() where app_id = p_app;
$$;

-- Aplica o progresso de um jogo e recalcula os contadores a partir das próprias tabelas.
create function public.apply_progress(p_user uuid, p_app integer, p_status text, p_unlocks jsonb)
returns table (unlocked integer, total integer, just_completed boolean)
language plpgsql volatile security invoker set search_path = '' as $$
declare v_unlocked integer; v_total integer; v_last timestamptz; v_prev public.user_games; v_done boolean;
begin
  select * into v_prev from public.user_games where user_id = p_user and app_id = p_app for update;
  if not found then return; end if;

  if p_status <> 'ok' then
    -- Falhas e privacidade não apagam o último progresso conhecido.
    update public.user_games set ach_status = p_status, sync_pending = false, synced_at = now()
      where user_id = p_user and app_id = p_app;
    return query select v_prev.unlocked_count, v_prev.total_count, false;
    return;
  end if;

  insert into public.user_achievements as ua (user_id, app_id, api_name, unlocked_at)
    select p_user, p_app, x.api_name, x.unlocked_at
    from jsonb_to_recordset(p_unlocks) as x(api_name text, unlocked_at timestamptz)
    join public.achievements a on a.app_id = p_app and a.api_name = x.api_name
  on conflict (user_id, app_id, api_name) do update set unlocked_at = coalesce(excluded.unlocked_at, ua.unlocked_at);

  delete from public.user_achievements ua where ua.user_id = p_user and ua.app_id = p_app and not exists (
    select 1 from jsonb_array_elements(p_unlocks) e where e ->> 'api_name' = ua.api_name);

  select count(*) into v_total from public.achievements where app_id = p_app;
  select count(*), max(unlocked_at) into v_unlocked, v_last
    from public.user_achievements where user_id = p_user and app_id = p_app;
  v_done := v_total > 0 and v_unlocked = v_total;

  update public.user_games set
    ach_status = case when v_total = 0 then 'none' else 'ok' end,
    sync_pending = false, synced_at = now(),
    unlocked_count = v_unlocked, total_count = v_total,
    completed_at = case when v_done then coalesce(completed_at, v_last, now()) end,
    -- Na primeira leitura, jogos já completos entram na vitrine sem disparar a celebração.
    celebrated_at = case when not v_done then null
                         when v_prev.completed_at is not null then celebrated_at
                         when v_prev.total_count = 0 then now() end
    where user_id = p_user and app_id = p_app;

  return query select v_unlocked, v_total, (v_done and v_prev.completed_at is null and v_prev.total_count > 0);
end $$;

-- Conta uma chamada de IA e devolve false quando o limite diário já foi atingido.
create function public.use_ai_quota(p_user uuid, p_limit integer)
returns boolean language sql volatile security invoker set search_path = '' as $$
  with got as (
    insert into public.ai_usage as u (user_id, day, used)
      select p_user, current_date, 1 where p_limit > 0
    on conflict (user_id, day) do update set used = u.used + 1 where u.used < p_limit
    returning 1
  ) select exists (select 1 from got)
$$;

revoke execute on function
  public.unlocks_by_month(), public.unlocks_by_rarity(),
  public.try_sync_lock(uuid, integer), public.import_library(uuid, jsonb, boolean),
  public.save_schema(integer, jsonb), public.save_rarity(integer, jsonb),
  public.apply_progress(uuid, integer, text, jsonb), public.use_ai_quota(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.unlocks_by_month(), public.unlocks_by_rarity() to authenticated, service_role;
grant execute on function
  public.try_sync_lock(uuid, integer), public.import_library(uuid, jsonb, boolean),
  public.save_schema(integer, jsonb), public.save_rarity(integer, jsonb),
  public.apply_progress(uuid, integer, text, jsonb), public.use_ai_quota(uuid, integer)
  to service_role;

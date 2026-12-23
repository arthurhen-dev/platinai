-- Platify 0.2: conta própria (e-mail e senha), sessões de jogo, avisos de conquista e limites de uso.

-- ───────────── Conta ─────────────
-- A conta nasce sem Steam; a ligação acontece depois, uma única vez por conta Steam.
alter table public.profiles alter column steam_id drop not null;
alter table public.profiles add column steam_linked_at timestamptz;
-- O endereço do perfil não aparece em nenhuma tela: deixa de ser guardado.
alter table public.profiles drop column profile_url;

-- ───────────── Conquista em foco ─────────────
alter table public.user_games
  add column active_api_name text,
  -- Horas que a Steam já contava quando o jogo entrou no Platify.
  add column baseline_minutes integer;
update public.user_games set baseline_minutes = playtime_minutes;
grant update (active_api_name) on public.user_games to authenticated;

-- ───────────── Sessões de jogo ─────────────
-- live: acompanhada enquanto o jogo estava aberto.
-- steam: horas que a Steam somou com o Platify sem acompanhar.
create table public.play_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  app_id integer not null,
  source text not null check (source in ('live', 'steam')),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  check (ended_at >= started_at),
  foreign key (user_id, app_id) references public.user_games (user_id, app_id) on delete cascade
);
create index play_sessions_timeline on public.play_sessions (user_id, ended_at desc);
create index play_sessions_game on public.play_sessions (user_id, app_id, ended_at desc);

-- ───────────── Aparelhos que recebem avisos ─────────────
create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_owner on public.push_subscriptions (user_id);

-- ───────────── Limites de uso ─────────────
-- As chaves são códigos derivados (HMAC), sem ligação com a conta: excluir a conta não zera o limite.
create table public.rate_limits (
  key text primary key,
  used integer not null,
  expires_at timestamptz not null
);
create index rate_limits_expiry on public.rate_limits (expires_at);

drop function public.use_ai_quota(uuid, integer);
drop table public.ai_usage;

do $$
declare t text;
begin
  foreach t in array array['play_sessions', 'push_subscriptions', 'rate_limits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
grant select on public.play_sessions to authenticated;
create policy "dono le" on public.play_sessions for select to authenticated using (user_id = (select auth.uid()));
-- push_subscriptions e rate_limits são usadas só pelo servidor: sem política, ninguém mais lê.

-- Conta um uso e devolve false quando o limite da janela já foi atingido. Também serve de trava curta.
create function public.hit_limit(p_key text, p_max integer, p_seconds integer)
returns boolean language plpgsql volatile security invoker set search_path = '' as $$
declare v_ok boolean;
begin
  if p_max <= 0 then return false; end if;
  if random() < 0.01 then delete from public.rate_limits where expires_at < now() - interval '1 day'; end if;
  with got as (
    insert into public.rate_limits as r (key, used, expires_at)
      values (p_key, 1, now() + make_interval(secs => p_seconds))
    on conflict (key) do update set
      used = case when r.expires_at < now() then 1 else r.used + 1 end,
      expires_at = case when r.expires_at < now() then excluded.expires_at else r.expires_at end
      where r.expires_at < now() or r.used < p_max
    returning 1
  ) select exists (select 1 from got) into v_ok;
  return v_ok;
end $$;

-- Marca que o jogo está aberto agora. Avisos com menos de 10 minutos de intervalo contam como a mesma sessão.
create function public.touch_session(p_user uuid, p_app integer)
returns timestamptz language plpgsql volatile security invoker set search_path = '' as $$
declare v_start timestamptz;
begin
  -- O overlay e o servidor podem avisar ao mesmo tempo.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 7));
  if not exists (select 1 from public.user_games where user_id = p_user and app_id = p_app) then return null; end if;
  update public.play_sessions s set ended_at = greatest(s.ended_at, now())
    where s.id = (
      select id from public.play_sessions
      where user_id = p_user and app_id = p_app and source = 'live' and ended_at > now() - interval '10 minutes'
      order by ended_at desc limit 1)
    returning s.started_at into v_start;
  if v_start is null then
    insert into public.play_sessions (user_id, app_id, source, started_at, ended_at)
      values (p_user, p_app, 'live', now(), now()) returning started_at into v_start;
  end if;
  return v_start;
end $$;

-- Soma, por jogo, as horas que a Steam contou e que nenhuma sessão registrou.
create function public.add_missing_sessions(p_user uuid)
returns void language sql volatile security invoker set search_path = '' as $$
  insert into public.play_sessions (user_id, app_id, source, started_at, ended_at)
  select g.user_id, g.app_id, 'steam', e.at - make_interval(mins => m.missing), e.at
  from public.user_games g
  cross join lateral (
    select g.playtime_minutes - g.baseline_minutes - coalesce(
      (select sum(extract(epoch from s.ended_at - s.started_at) / 60) from public.play_sessions s
        where s.user_id = g.user_id and s.app_id = g.app_id), 0)::integer as missing
  ) m
  cross join lateral (select least(coalesce(g.last_played_at, now()), now()) as at) e
  where g.user_id = p_user and g.playtime_minutes > g.baseline_minutes and m.missing >= 5
$$;

create or replace function public.import_library(p_user uuid, p_games jsonb, p_full boolean)
returns integer language plpgsql volatile security invoker set search_path = '' as $$
declare v_pending integer; v_first boolean;
begin
  select library_synced_at is null into v_first from public.profiles where id = p_user;
  create temp table _lib on commit drop as
    select distinct on (app_id) * from jsonb_to_recordset(p_games) as x(
      app_id integer, name text, icon_url text, playtime integer, playtime_2weeks integer,
      last_played timestamptz, has_stats boolean);

  insert into public.games as g (app_id, name, icon_url)
    select app_id, name, icon_url from pg_temp._lib
  on conflict (app_id) do update
    set name = excluded.name, icon_url = coalesce(excluded.icon_url, g.icon_url);

  insert into public.user_games as ug
    (user_id, app_id, playtime_minutes, playtime_2weeks, last_played_at, ach_status, sync_pending, baseline_minutes)
    select p_user, app_id, coalesce(playtime, 0), coalesce(playtime_2weeks, 0), last_played,
           case when has_stats then 'pending' else 'none' end, has_stats,
           -- Na primeira leitura as horas antigas não viram sessão; jogo comprado depois conta desde o zero.
           case when v_first then coalesce(playtime, 0) else 0 end
    from pg_temp._lib
  on conflict (user_id, app_id) do update set
    owned = true,
    playtime_minutes = excluded.playtime_minutes,
    playtime_2weeks = excluded.playtime_2weeks,
    baseline_minutes = coalesce(ug.baseline_minutes, excluded.playtime_minutes),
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

  perform public.add_missing_sessions(p_user);
  update public.profiles set library_synced_at = now(), library_public = true where id = p_user;

  select count(*) into v_pending from public.user_games where user_id = p_user and sync_pending;
  drop table pg_temp._lib;
  return v_pending;
end $$;

-- Agora também devolve o que acabou de ser desbloqueado, para os avisos.
drop function public.apply_progress(uuid, integer, text, jsonb);
create function public.apply_progress(p_user uuid, p_app integer, p_status text, p_unlocks jsonb)
returns table (unlocked integer, total integer, just_completed boolean, fresh jsonb)
language plpgsql volatile security invoker set search_path = '' as $$
declare v_unlocked integer; v_total integer; v_last timestamptz; v_prev public.user_games; v_done boolean; v_fresh jsonb;
begin
  select * into v_prev from public.user_games where user_id = p_user and app_id = p_app for update;
  if not found then return; end if;

  if p_status <> 'ok' then
    -- Falhas e privacidade não apagam o último progresso conhecido.
    update public.user_games set ach_status = p_status, sync_pending = false, synced_at = now()
      where user_id = p_user and app_id = p_app;
    return query select v_prev.unlocked_count, v_prev.total_count, false, '[]'::jsonb;
    return;
  end if;

  -- Só vale como novidade o que apareceu depois de uma leitura anterior e aconteceu há pouco:
  -- importar a biblioteca não pode gerar centenas de avisos.
  select coalesce(jsonb_agg(jsonb_build_object('api_name', a.api_name, 'name', a.display_name,
           'icon_url', a.icon_url, 'unlocked_at', x.unlocked_at) order by x.unlocked_at), '[]'::jsonb) into v_fresh
    from jsonb_to_recordset(p_unlocks) as x(api_name text, unlocked_at timestamptz)
    join public.achievements a on a.app_id = p_app and a.api_name = x.api_name
    where v_prev.total_count > 0 and x.unlocked_at > now() - interval '3 hours'
      and not exists (select 1 from public.user_achievements ua
        where ua.user_id = p_user and ua.app_id = p_app and ua.api_name = x.api_name);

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

  update public.user_games ug set
    ach_status = case when v_total = 0 then 'none' else 'ok' end,
    sync_pending = false, synced_at = now(),
    unlocked_count = v_unlocked, total_count = v_total,
    -- A conquista em foco sai de cena quando é desbloqueada.
    active_api_name = case when exists (select 1 from public.user_achievements ua
      where ua.user_id = p_user and ua.app_id = p_app and ua.api_name = ug.active_api_name) then null else ug.active_api_name end,
    completed_at = case when v_done then coalesce(completed_at, v_last, now()) end,
    -- Na primeira leitura, jogos já completos entram na vitrine sem disparar a celebração.
    celebrated_at = case when not v_done then null
                         when v_prev.completed_at is not null then celebrated_at
                         when v_prev.total_count = 0 then now() end
    where user_id = p_user and app_id = p_app;

  return query select v_unlocked, v_total, (v_done and v_prev.completed_at is null and v_prev.total_count > 0), v_fresh;
end $$;

-- Uma lista incompleta da Steam não pode apagar guias e anotações de todo mundo.
create or replace function public.save_schema(p_app integer, p_items jsonb)
returns void language plpgsql volatile security invoker set search_path = '' as $$
declare v_now integer; v_before integer;
begin
  v_now := jsonb_array_length(p_items);
  select count(*) into v_before from public.achievements where app_id = p_app;
  if v_now > 0 then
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
    if v_now * 2 >= v_before then
      delete from public.achievements a where a.app_id = p_app and not exists (
        select 1 from jsonb_array_elements(p_items) e where e ->> 'api_name' = a.api_name);
    end if;
  end if;
  update public.games set schema_synced_at = now() where app_id = p_app;
end $$;

revoke execute on function
  public.hit_limit(text, integer, integer), public.touch_session(uuid, integer), public.add_missing_sessions(uuid),
  public.apply_progress(uuid, integer, text, jsonb)
  from public, anon, authenticated;
grant execute on function
  public.hit_limit(text, integer, integer), public.touch_session(uuid, integer), public.add_missing_sessions(uuid),
  public.apply_progress(uuid, integer, text, jsonb)
  to service_role;

-- Tabelas criadas daqui para a frente nascem fechadas.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

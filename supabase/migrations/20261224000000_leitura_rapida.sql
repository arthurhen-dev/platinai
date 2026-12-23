-- Primeira leitura sem espera: o programa de PC mostra na hora o que a Steam já guarda no computador
-- e confere cada jogo depois. Enquanto não confere, o jogo fica marcado como provisório.
alter table public.user_games add column provisional boolean not null default false;

-- Vários jogos de uma vez, só os que nunca foram conferidos.
-- p_items: [{app_id, schema: [{api_name, display_name, …}], unlocks: [{api_name, unlocked_at}]}]
create function public.seed_progress(p_user uuid, p_items jsonb)
returns integer language plpgsql volatile security invoker set search_path = '' as $$
declare v_count integer;
begin
  create temp table _seed on commit drop as
    select x.app_id, x.schema, x.unlocks, g.schema_synced_at is null as fresh
    from jsonb_to_recordset(p_items) as x(app_id integer, schema jsonb, unlocks jsonb)
    join public.user_games ug on ug.user_id = p_user and ug.app_id = x.app_id and ug.synced_at is null
    join public.games g on g.app_id = x.app_id;

  insert into public.achievements (app_id, api_name, display_name, description, hidden, icon_url, icon_gray_url, position)
    select s.app_id, a.api_name, a.display_name, nullif(a.description, ''), coalesce(a.hidden, false), a.icon_url, a.icon_gray_url, coalesce(a.position, 0)
    from pg_temp._seed s cross join lateral jsonb_to_recordset(s.schema) as a(api_name text, display_name text,
      description text, hidden boolean, icon_url text, icon_gray_url text, position integer)
    where s.fresh
  on conflict (app_id, api_name) do nothing;

  insert into public.user_achievements as ua (user_id, app_id, api_name, unlocked_at)
    select p_user, s.app_id, u.api_name, u.unlocked_at
    from pg_temp._seed s cross join lateral jsonb_to_recordset(s.unlocks) as u(api_name text, unlocked_at timestamptz)
    join public.achievements a on a.app_id = s.app_id and a.api_name = u.api_name
  on conflict (user_id, app_id, api_name) do update set unlocked_at = coalesce(excluded.unlocked_at, ua.unlocked_at);

  with sums as (
    select s.app_id,
      (select count(*) from public.achievements a where a.app_id = s.app_id)::integer as total,
      (select count(*) from public.user_achievements ua where ua.user_id = p_user and ua.app_id = s.app_id)::integer as unlocked,
      (select max(ua.unlocked_at) from public.user_achievements ua where ua.user_id = p_user and ua.app_id = s.app_id) as latest
    from pg_temp._seed s
  )
  update public.user_games ug set
    provisional = true, ach_status = 'ok', unlocked_count = n.unlocked, total_count = n.total,
    completed_at = case when n.unlocked = n.total then n.latest end,
    celebrated_at = case when n.unlocked = n.total then now() end
    from sums n where ug.user_id = p_user and ug.app_id = n.app_id and n.total > 0;
  get diagnostics v_count = row_count;
  drop table pg_temp._seed;
  return v_count;
end $$;

-- Só os números, quando a lista de conquistas ainda não está à mão. Vale o maior progresso conhecido.
-- p_items: [{app_id, unlocked, total}]
create function public.seed_counts(p_user uuid, p_items jsonb)
returns integer language plpgsql volatile security invoker set search_path = '' as $$
declare v_count integer;
begin
  update public.user_games ug set
    provisional = true, unlocked_count = least(x.unlocked, x.total), total_count = x.total,
    celebrated_at = case when x.unlocked >= x.total then now() end
    from jsonb_to_recordset(p_items) as x(app_id integer, unlocked integer, total integer)
    where ug.user_id = p_user and ug.app_id = x.app_id and ug.synced_at is null
      and x.total > 0 and x.unlocked >= 0 and (ug.total_count = 0 or x.unlocked > ug.unlocked_count);
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Igual à anterior, mas um progresso provisório ainda conta como primeira leitura: não gera aviso nem comemoração.
create or replace function public.apply_progress(p_user uuid, p_app integer, p_status text, p_unlocks jsonb)
returns table (unlocked integer, total integer, just_completed boolean, fresh jsonb)
language plpgsql volatile security invoker set search_path = '' as $$
declare v_unlocked integer; v_total integer; v_last timestamptz; v_prev public.user_games; v_done boolean; v_known boolean; v_fresh jsonb;
begin
  select * into v_prev from public.user_games where user_id = p_user and app_id = p_app for update;
  if not found then return; end if;
  v_known := v_prev.total_count > 0 and not v_prev.provisional;

  if p_status <> 'ok' then
    -- Falhas e privacidade não apagam o último progresso conhecido.
    update public.user_games set ach_status = p_status, sync_pending = false, synced_at = now()
      where user_id = p_user and app_id = p_app;
    return query select v_prev.unlocked_count, v_prev.total_count, false, '[]'::jsonb;
    return;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('api_name', a.api_name, 'name', a.display_name,
           'icon_url', a.icon_url, 'unlocked_at', x.unlocked_at) order by x.unlocked_at), '[]'::jsonb) into v_fresh
    from jsonb_to_recordset(p_unlocks) as x(api_name text, unlocked_at timestamptz)
    join public.achievements a on a.app_id = p_app and a.api_name = x.api_name
    where v_known and x.unlocked_at > now() - interval '3 hours'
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
    sync_pending = false, synced_at = now(), provisional = false,
    unlocked_count = v_unlocked, total_count = v_total,
    -- A conquista em foco sai de cena quando é desbloqueada.
    active_api_name = case when exists (select 1 from public.user_achievements ua
      where ua.user_id = p_user and ua.app_id = p_app and ua.api_name = ug.active_api_name) then null else ug.active_api_name end,
    completed_at = case when v_done then case when v_known then coalesce(completed_at, v_last, now()) else coalesce(v_last, completed_at, now()) end end,
    -- Na primeira leitura, jogos já completos entram na vitrine sem disparar a celebração.
    celebrated_at = case when not v_done then null
                         when not v_known then coalesce(celebrated_at, now())
                         when v_prev.completed_at is not null then celebrated_at end
    where user_id = p_user and app_id = p_app;

  return query select v_unlocked, v_total, (v_done and v_prev.completed_at is null and v_known), v_fresh;
end $$;

revoke all on function public.seed_progress(uuid, jsonb), public.seed_counts(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.seed_progress(uuid, jsonb), public.seed_counts(uuid, jsonb) to service_role;

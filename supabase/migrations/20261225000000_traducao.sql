-- Tradução feita neste PC para conquistas que a Steam só tem em inglês.
-- translated_from guarda o texto que foi traduzido: se a Steam mudar a descrição, a tradução antiga deixa de valer.
-- description_pt nulo com translated_from preenchido: a tradução não ficou boa e o texto original continua.
alter table public.achievements add column description_pt text, add column translated_from text;

-- p_items: [{api_name, source, text}]
create function public.save_translation(p_app integer, p_items jsonb)
returns void language sql volatile security invoker set search_path = '' as $$
  update public.achievements a set description_pt = x.text, translated_from = x.source
    from jsonb_to_recordset(p_items) as x(api_name text, source text, text text)
    where a.app_id = p_app and a.api_name = x.api_name;
$$;
revoke all on function public.save_translation(integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_translation(integer, jsonb) to service_role;

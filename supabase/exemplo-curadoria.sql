-- Modelo para cadastrar informações conferidas por você. Troque os valores entre <>.
-- Rode no SQL Editor do Supabase. A fonte é obrigatória nas duas tabelas.

-- 1. Marcar uma conquista como perdível, com a fonte:
-- insert into public.achievement_facts (app_id, api_name, missable, note, source_url)
-- values (<app_id>, '<api_name>', true, '<quando ela deixa de estar disponível>', 'https://steamcommunity.com/sharedfiles/filedetails/?id=<id>')
-- on conflict (app_id, api_name) do update set missable = excluded.missable, note = excluded.note, source_url = excluded.source_url;

-- 2. Promover um guia gerado por IA depois de conferir as fontes:
-- update public.guides set status = 'verified', updated_at = now() where app_id = <app_id> and api_name = '<api_name>';
-- update public.platinum_guides set status = 'verified', updated_at = now() where app_id = <app_id>;

-- Para descobrir o api_name de uma conquista:
-- select api_name, display_name from public.achievements where app_id = <app_id> order by position;

-- Tags da loja da Steam em cada jogo e imagens de fundo em alta resolução.
alter table public.games add column if not exists tags text[] not null default '{}';

-- Refaz uma vez as imagens (agora em 4K), as tags e as descrições das conquistas ocultas na próxima atualização.
update public.games set art_synced_at = null, schema_synced_at = null;
update public.user_games set sync_pending = true where owned;

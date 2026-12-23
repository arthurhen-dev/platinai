-- A imagem de fundo deixa de ser foto da loja e passa a ser arte de divulgação: busca todas de novo.
update public.games set wide_url = null;
-- Jogo minimizado na lista de "Quero platinar".
alter table public.journey_games add column if not exists compact boolean not null default false;

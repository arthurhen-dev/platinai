-- Imagem 16:9 da loja, para o fundo em tela cheia. Vazio = a Steam não tem; nulo = ainda não buscamos.
alter table public.games add column if not exists wide_url text;

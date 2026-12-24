# Rodar como servidor

O programa de PC não precisa de nada disto. Este modo serve para quem quer publicar o Platin.ai em um endereço próprio, com contas para várias pessoas e notificações no celular. Ele usa Supabase e uma chave da Steam.

## Ligar o servidor

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo e de `npm install`.

### 1. Supabase (banco de dados e contas)

1. Crie um projeto em https://supabase.com/dashboard.
2. Em **SQL Editor**, execute todos os arquivos de `supabase/migrations`, na ordem do nome. Quem usa a CLI pode rodar `npx supabase link` e `npx supabase db push`.
3. Em **Authentication > Sign In / Providers > Email**, deixe ligados o cadastro por e-mail e a confirmação de e-mail.
4. Em **Authentication > URL Configuration**, use seu endereço em **Site URL** e adicione `SEU_ENDERECO/auth/confirmar**` em **Redirect URLs**.
5. Antes de abrir para outras pessoas, configure um SMTP próprio em **Authentication > Emails**. O envio que vem com o Supabase é só para teste.

### 2. Chave da Steam

1. Entre em https://steamcommunity.com/dev/apikey. Contas limitadas da Steam não podem criar chave.
2. No campo de domínio, use `localhost` para testar ou o seu domínio.

### 3. Notificações

Rode `npm run chaves` e guarde o par em `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`. Não troque depois: quem já ligou os avisos precisaria ligar de novo.

### 4. Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha.

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `APP_URL` | sim | Endereço exato usado no navegador, sem barra no final |
| `STEAM_API_KEY` | sim | Chave do passo 2 |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | sim | Endereço e chave publishable (ou anon) do projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | sim | Chave secret (ou service_role). Só o servidor usa |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | para notificações | Par do passo 3 |
| `CONTACT_EMAIL` | para publicar | Aparece na política de privacidade |
| `STEAM_LANGUAGE` | não | Idioma das conquistas. Padrão: `brazilian` |
| `WATCHER`, `CRON_SECRET` | não | Ronda de conquistas, explicada abaixo |
| `OVERLAY_DOWNLOAD_URL` | não | Link do programa de PC em Configurações |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | não | Opcional: pesquisa de guias por IA, com fontes |
| `AI_DAILY_LIMIT`, `AI_GLOBAL_DAILY_LIMIT` | não | Limite por pessoa (40) e somando todo mundo (500), por dia |

Nenhuma delas vai para o navegador, menos a chave pública das notificações. Nunca envie o `.env.local` para o GitHub.

### 5. Entrar

Rode `npm run dev`, crie sua conta, confirme o e-mail e ligue a Steam. A biblioteca é importada sozinha. Se a Steam estiver escondendo seus jogos, o app mostra o que deixar público.

## Como as conquistas chegam

- **No PC:** o overlay lê os arquivos que o cliente da Steam grava em `appcache/stats` e mostra o aviso 5 segundos depois. O tempo e o canto da tela mudam nas configurações dele. Se o arquivo não mudar, o servidor ainda descobre pela Steam em até meio minuto.
- **No celular:** o servidor faz uma ronda por minuto, vê quem está jogando e envia a notificação. Funciona com o app fechado e sem o overlay. O perfil da Steam precisa estar público e online.
- **Sessões:** as horas começam a contar quando você liga a Steam. O que for jogado sem acompanhamento entra de uma vez, com o total que a Steam informar.

A ronda roda dentro do servidor quando ele fica sempre ligado (`npm start`). Em hospedagem serverless, defina `WATCHER=off` e `CRON_SECRET`, e agende uma chamada por minuto:

```bash
curl -H "Authorization: Bearer SEU_CRON_SECRET" https://SEU_ENDERECO/api/cron/vigiar
```

## Jogos e guias

Qualquer jogo da Steam com conquistas funciona, inclusive fora da biblioteca, em **Explorar jogos**. Os destaques ficam em `src/lib/catalog.ts`.

O roteiro de um jogo vem de um destes lugares, nesta ordem:

1. Tabela `platinum_guides` e `guides` do banco (curadoria ou pesquisa por IA, sempre com fontes).
2. Arquivos em `src/content/roteiros`, um por jogo, pesquisados e com fontes. O `index.ts` importa todos.
3. Sem nenhum dos dois, um roteiro montado com os dados da Steam: tipo e raridade de cada conquista.

As descrições das conquistas ocultas vêm do endereço oficial `IPlayerService/GetGameAchievements`.

Com `AI_PROVIDER=anthropic`, cada chamada abaixo gera o guia do próximo jogo em destaque que ainda não tem um. O uso é cobrado pelo provedor, então comece com poucos:

```bash
curl -H "Authorization: Bearer SEU_CRON_SECRET" https://SEU_ENDERECO/api/cron/guias
```

`AI_PROVIDER=openai-compatible` só conversa, sem pesquisar nem gerar guias. Para marcar um guia como revisado, veja `supabase/exemplo-curadoria.sql`.

## Colocar no ar e no celular

O celular precisa alcançar o servidor, então publique o projeto em uma hospedagem com Node.js e HTTPS.

1. Cadastre as mesmas variáveis na hospedagem, com `APP_URL` igual ao domínio final em `https://`.
2. Comandos: `npm run build` e `npm start`.
3. No Android, abra o site no Chrome e toque em **Instalar app**. No iPhone, use **Compartilhar > Adicionar à Tela de Início**.
4. Abra o app instalado e ligue **Configurações > Notificações no celular**. No iPhone, os avisos só funcionam no app instalado, a partir do iOS 16.4.

Gerar um guia completo pode levar alguns minutos: a hospedagem precisa permitir requisições de até 300 segundos.

## Segurança neste modo

- A senha da Steam é digitada só no site da Steam. A senha do Platin.ai fica no Supabase, embaralhada.
- Cada pessoa só lê e altera os próprios dados, por políticas de RLS no banco. Progresso e sessões só podem ser gravados pelo servidor.
- Login, cadastro, consultas à Steam e IA têm limite de uso, e excluir a conta não zera a contagem.
- Leia a página `/privacidade` e ajuste ao seu caso antes de abrir o app para outras pessoas.

# Execução como servidor

Esta configuração não é necessária para o programa de PC. Ela permite publicar o Platin.ai em um endereço próprio, com contas para várias pessoas e notificações no celular. Exige Supabase e uma chave da Steam.

## Configuração do servidor

Requisitos: [Node.js](https://nodejs.org) 22 ou superior e `npm install`.

### 1. Supabase (banco de dados e contas)

1. Crie um projeto em https://supabase.com/dashboard.
2. Em **SQL Editor**, execute todos os arquivos de `supabase/migrations`, na ordem do nome. Com a CLI, execute `npx supabase link` e `npx supabase db push`.
3. Em **Authentication > Sign In / Providers > Email**, ative o cadastro por e-mail e a confirmação de e-mail.
4. Em **Authentication > URL Configuration**, use seu endereço em **Site URL** e adicione `SEU_ENDERECO/auth/confirmar**` em **Redirect URLs**.
5. Antes de liberar o acesso a outras pessoas, configure um SMTP próprio em **Authentication > Emails**. O envio padrão do Supabase é destinado a testes.

### 2. Chave da Steam

1. Acesse https://steamcommunity.com/dev/apikey. Contas limitadas da Steam não podem criar chaves.
2. No campo de domínio, use `localhost` para testar ou o seu domínio.

### 3. Notificações

Execute `npm run chaves` e salve o par em `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`. Não altere as chaves depois: os usuários precisariam ativar as notificações novamente.

### 4. Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha os valores.

| Variável | Obrigatória | Função |
|---|---|---|
| `APP_URL` | sim | Endereço exato usado no navegador, sem barra no final |
| `STEAM_API_KEY` | sim | Chave do passo 2 |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | sim | Endereço e chave publishable (ou anon) do projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | sim | Chave secret (ou service_role), usada somente pelo servidor |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | para notificações | Par do passo 3 |
| `CONTACT_EMAIL` | para publicar | Exibido na política de privacidade |
| `STEAM_LANGUAGE` | não | Idioma das conquistas. Padrão: `brazilian` |
| `WATCHER`, `CRON_SECRET` | não | Verificação periódica de conquistas, descrita abaixo |
| `OVERLAY_DOWNLOAD_URL` | não | Link do programa de PC em Ajustes |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | não | Pesquisa de roteiros por IA, com fontes |
| `AI_DAILY_LIMIT`, `AI_GLOBAL_DAILY_LIMIT` | não | Limite diário por pessoa (40) e total (500) |

Somente a chave pública das notificações é enviada ao navegador. Nunca envie o `.env.local` para o GitHub.

### 5. Primeiro acesso

Execute `npm run dev`, crie a conta, confirme o e-mail e conecte a Steam. A biblioteca é importada automaticamente. Se os jogos não estiverem visíveis na Steam, o app indica o que tornar público.

## Detecção de conquistas

- **No PC:** o overlay lê os arquivos gravados pelo cliente da Steam em `appcache/stats` e exibe a notificação em seguida. O tempo e a posição na tela são definidos em **Configurações de overlay**. Se o arquivo não for atualizado, o servidor detecta a conquista pela Steam em até 30 segundos.
- **No celular:** o servidor verifica a cada minuto quem está jogando e envia a notificação, mesmo com o app fechado e sem o overlay. O perfil da Steam deve estar público e online.
- **Sessões:** as horas são contabilizadas a partir da conexão com a Steam. O tempo jogado sem acompanhamento é adicionado com o total informado pela Steam.

A verificação é executada no próprio servidor quando ele permanece ativo (`npm start`). Em hospedagem serverless, defina `WATCHER=off` e `CRON_SECRET` e agende uma chamada por minuto:

```bash
curl -H "Authorization: Bearer SEU_CRON_SECRET" https://SEU_ENDERECO/api/cron/vigiar
```

## Jogos e roteiros

O app é compatível com qualquer jogo da Steam com conquistas, inclusive fora da biblioteca, em **Explorar**. Os destaques ficam em `src/lib/catalog.ts`.

O roteiro de um jogo é obtido nesta ordem:

1. Tabela `platinum_guides` e `guides` do banco (curadoria ou pesquisa por IA, sempre com fontes).
2. Arquivos em `src/content/roteiros`, um por jogo, com fontes. O `index.ts` importa todos.
3. Na ausência de ambos, um roteiro gerado com os dados da Steam: tipo e raridade de cada conquista.

As descrições das conquistas ocultas são obtidas do endereço oficial `IPlayerService/GetGameAchievements`.

Com `AI_PROVIDER=anthropic`, cada chamada abaixo gera o roteiro do próximo jogo em destaque que ainda não tem um. O uso é cobrado pelo provedor:

```bash
curl -H "Authorization: Bearer SEU_CRON_SECRET" https://SEU_ENDERECO/api/cron/guias
```

`AI_PROVIDER=openai-compatible` não pesquisa nem gera roteiros. Para marcar um roteiro como revisado, consulte `supabase/exemplo-curadoria.sql`.

## Publicação e acesso pelo celular

Publique o projeto em uma hospedagem com Node.js e HTTPS, acessível pelo celular.

1. Cadastre as mesmas variáveis na hospedagem, com `APP_URL` igual ao domínio final em `https://`.
2. Comandos: `npm run build` e `npm start`.
3. No Android, abra o site no Chrome e selecione **Instalar app**. No iPhone, use **Compartilhar > Adicionar à Tela de Início**.
4. Abra o app instalado e ative as notificações em **Ajustes**. No iPhone, as notificações exigem o app instalado e o iOS 16.4 ou superior.

A geração de um roteiro completo pode levar alguns minutos. A hospedagem deve permitir requisições de até 300 segundos.

## Segurança neste modo

- A senha da Steam é digitada somente no site da Steam. A senha do Platin.ai é armazenada no Supabase em formato de hash.
- Cada pessoa lê e altera somente os próprios dados, por políticas de RLS no banco. Progresso e sessões são gravados somente pelo servidor.
- Login, cadastro, consultas à Steam e IA têm limite de uso. Excluir a conta não reinicia a contagem.
- Revise a página `/privacidade` e adapte-a ao seu caso antes de liberar o acesso a outras pessoas.

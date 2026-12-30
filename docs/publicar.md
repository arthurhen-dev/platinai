# Publicar uma versão

A publicação é feita pelo GitHub, em `.github/workflows/publicar.yml`. A cada push na `main`, o fluxo verifica a versão de `desktop/package.json`. Se ela ainda não tem release, o fluxo executa os testes, gera e assina o instalador, cria a tag e publica. Os programas abertos notificam a nova versão em até 30 segundos; os minimizados na bandeja, em até 2 minutos.

## Lançamento

1. Aumente a versão em `desktop/package.json` e descreva as mudanças em `desktop/novidades.json`. Correções só de texto dispensam a descrição: sem ela, o app abre direto no Início.
2. Se o visual mudou, inclua as imagens em `src/content/novidades.ts` e `public/novidades/<versão>`.
3. Faça o commit e o push.

O andamento é exibido na aba **Actions**. Um push sem nova versão não publica nada.

O instalador tem cerca de 190 MB, mas os programas a partir da 1.7.5 baixam somente as partes que mudaram. O `Platin.apk` anexado é o de `android/Platin.apk`.

## Mac

O app para Mac é montado em uma máquina macOS do GitHub e entra na mesma release, alguns minutos depois do Windows, em dois arquivos: `Platin.ai.Mac.zip` e `Platin.ai.Mac.zip.aviso`, usado pelas atualizações. Se faltar máquina no GitHub, o Windows é publicado do mesmo jeito. Para completar, abra a execução em **Actions** e selecione **Re-run failed jobs**.

O app não é certificado pela Apple, o que exige uma conta paga de desenvolvedor. Por isso o Mac pede confirmação na primeira abertura.

## Configuração inicial

1. No repositório, acesse **Settings > Secrets and variables > Actions > New repository secret**.
2. Nome: `CHAVE_ATUALIZACAO`. Valor: o texto completo da chave que assina as atualizações (`.pem`).

O programa instalado aceita somente versões assinadas com essa chave. Nunca inclua a chave no código. O acesso à conta do GitHub permite publicar para todos os usuários; ative a verificação em duas etapas.

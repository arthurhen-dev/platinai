# Publicar uma versão

A publicação é feita pelo GitHub, em `.github/workflows/publicar.yml`. A cada push na `main`, o fluxo verifica a versão de `desktop/package.json`. Se ela ainda não tem release, o fluxo executa os testes, gera e assina o instalador, cria a tag e publica. Os programas abertos notificam a nova versão em até 30 segundos; os minimizados na bandeja, em até 2 minutos.

## Lançamento

1. Aumente a versão em `desktop/package.json` e descreva as mudanças em `desktop/novidades.json`.
2. Faça o commit e o push.

O andamento é exibido na aba **Actions**. Um push sem nova versão não publica nada.

## Configuração inicial

1. No repositório, acesse **Settings > Secrets and variables > Actions > New repository secret**.
2. Nome: `CHAVE_ATUALIZACAO`. Valor: o texto completo da chave que assina as atualizações (`.pem`).

O programa instalado aceita somente versões assinadas com essa chave. Nunca inclua a chave no código. O acesso à conta do GitHub permite publicar para todos os usuários; ative a verificação em duas etapas.

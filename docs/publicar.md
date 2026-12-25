# Publicar uma versão

Quem publica é o GitHub, em `.github/workflows/publicar.yml`. A cada push na `main`, ele olha a versão de `desktop/package.json`. Se ela ainda não tem release, ele roda os testes, monta o instalador, assina, cria a tag e publica. Os programas abertos avisam em até 30 segundos depois disso; os que estão só na bandeja, em até 2 minutos.

## Para lançar

1. Aumente a versão em `desktop/package.json` e escreva o que mudou em `desktop/novidades.json`.
2. Faça o commit e o push.

O andamento aparece na aba **Actions**. Push sem versão nova não publica nada.

## Configuração, uma vez só

1. No repositório: **Settings > Secrets and variables > Actions > New repository secret**.
2. Nome: `CHAVE_ATUALIZACAO`. Valor: o texto inteiro da chave que assina as atualizações (`.pem`).

O programa instalado só aceita versão assinada com essa chave. Nunca ponha a chave no código. Quem tem acesso à conta do GitHub consegue publicar para todo mundo: use a verificação em duas etapas.

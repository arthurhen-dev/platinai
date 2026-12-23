# Platin.aí

Mostra o que falta em cada jogo da sua Steam e o caminho até os 100%, em uma janela normal, por cima do jogo e no celular.

![Tela inicial com as capas dos jogos e o progresso em cada um](docs/inicio.jpg)

| | |
|---|---|
| ![Página de um jogo, com 52 de 57 conquistas](docs/jogo.jpg) | ![Roteiro de um jogo, dividido em etapas](docs/roteiro.jpg) |
| ![Explorar, com os jogos separados por categoria](docs/explorar.jpg) | ![Platinas, com os jogos em 100%](docs/platinas.jpg) |

## Baixar

Vá em [**Releases**](https://github.com/arthurhen-dev/Platin-ai/releases/latest):

- **Windows:** `Instalar.Platify.X.Y.Z.exe`
- **Android:** `Platin.ai.X.Y.Z.apk`

Depois é só abrir e clicar em **Conectar minha Steam**. Não precisa criar conta nem configurar chave nenhuma.

O instalador não tem certificado pago, então o Windows mostra um aviso na primeira vez: clique em **Mais informações** e em **Executar assim mesmo**. As versões novas chegam pelo próprio programa.

Na Steam, deixe **Meu perfil** e **Detalhes dos jogos** como públicos em [Privacidade](https://steamcommunity.com/my/edit/settings).

## No celular

O celular mostra o Platin.aí do seu PC pelo Wi-Fi de casa. O programa precisa estar aberto no computador.

1. No PC, abra **Ajustes > Celular** e ligue **Usar no celular**. Se o Windows perguntar, permita em redes privadas.
2. Aponte a câmera para o código. Ou abra o app do Android e digite o endereço e os 8 números que aparecem na tela.

No iPhone funciona pelo Safari, com o mesmo código. Use só em uma rede em que você confia: dentro de casa, a conexão não é cifrada.

## Por cima do jogo

| Atalho | O que faz |
|---|---|
| `Shift+F1` | Abre e fecha a tela por cima do jogo |
| `Shift+F2` | Fixa e esconde o cartão com o próximo passo |
| `Shift+F3` | Conclui o passo do cartão |

O jogo precisa estar em janela ou em tela cheia sem bordas. O programa não injeta nada no jogo e não lê a memória dele. Mesmo assim, em jogos com anti-cheat, confira as regras antes de usar.

## Seus dados

- Ficam só no seu PC, em `%APPDATA%\Platify`. Não existe conta nem servidor do Platin.aí.
- O login acontece na página da Steam. O programa não vê sua senha e apaga a sessão da Steam logo depois.
- Ele só lê. Não desbloqueia conquistas.
- Em **Ajustes** dá para baixar uma cópia ou excluir tudo.

## Sobre os roteiros

Os roteiros de `src/content/roteiros` foram pesquisados por IA e não passaram por revisão humana. Cada arquivo traz as fontes usadas. Confira nelas antes de uma escolha sem volta no jogo. Os jogos sem roteiro usam só os dados da Steam.

## Para desenvolver

Precisa do [Node.js](https://nodejs.org) 24 ou mais novo e, para gerar o instalador, do [NSIS](https://nsis.sourceforge.io).

```bash
npm install
npm test
cd desktop
npm install
npm test
npm run instalador     # sai em desktop/dist
```

O servidor e o banco (PostgreSQL em WebAssembly) vão dentro do programa e só atendem este PC. A lista de jogos vem da página que a Steam mostra no login; o resto vem do perfil público e dos arquivos do cliente da Steam.

| Pasta | O que tem |
|---|---|
| `src/app` | Telas e rotas |
| `src/lib/local` | Banco neste PC |
| `src/lib/steam` | Leitura da Steam, com e sem chave |
| `src/content/roteiros` | Roteiros, um arquivo por jogo |
| `desktop/src` | Programa de Windows: janela, overlay, celular e atualização |
| `android` | App de Android |
| `supabase/migrations` | Estrutura do banco |

Também dá para publicar como site, com contas: veja [docs/servidor.md](docs/servidor.md).

### Lançar uma versão

1. Aumente a versão em `desktop/package.json` e escreva o que mudou em `desktop/novidades.json`.
2. Rode `npm run instalador` em `desktop`.
3. Crie a release `vX.Y.Z` com `Instalar.Platify.X.Y.Z.exe` (pontos no lugar dos espaços) e `platify-atualizacao.json`.

A atualização é assinada com uma chave que não está no repositório (`PLATIFY_CHAVE`). Sem ela, os programas instalados recusam a versão nova.

---

Projeto independente, sem vínculo com a Valve. Steam e os nomes dos jogos pertencem aos seus donos.

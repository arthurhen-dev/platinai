# Platin.ai

Um app para guiar jogadores a fazerem conquistas e platinar jogos. Com suporte parcial aos jogos da STEAM.

![Tela inicial com as capas dos jogos e o progresso em cada um](docs/inicio.jpg)

| | |
|---|---|
| ![Página de um jogo, com 52 de 57 conquistas](docs/jogo.jpg) | ![Roteiro de um jogo, dividido em etapas](docs/roteiro.jpg) |
| ![Explorar, com os jogos separados por categoria](docs/explorar.jpg) | ![Platinas, com os jogos em 100%](docs/platinas.jpg) |

## Baixar

Vá em [**Releases**](https://github.com/arthurhen-dev/platinai/releases/latest):

- **Windows:** `Instalar.Platify.exe`
- **Android:** `Platin.apk`

Depois é só abrir e clicar em **Conectar minha Steam**.

O Windows mostra um aviso na primeira vez: clique em **Mais informações** e em **Executar assim mesmo**. Novas atualizações são notificadas pelo próprio app.

Na Steam, deixe **Meu perfil** e **Detalhes dos jogos** como públicos em [Privacidade](https://steamcommunity.com/my/edit/settings).

## No celular

O celular mostra o Platin.ai do seu PC pelo Wi-Fi de casa. O programa precisa estar aberto no computador.

1. No PC, abra **Ajustes > Celular** e ligue **Usar no celular**. Se o Windows perguntar, permita em redes privadas.
2. Aponte a câmera para o código. Ou abra o app do Android e digite o endereço e os 8 números que aparecem na tela.

No iPhone funciona pelo Safari, com o mesmo código. Use só em uma rede em que você confia: dentro de casa, a conexão não é cifrada.

## Overlay em game

| Atalho | O que faz |
|---|---|
| `Shift+F1` | Abrir/fechar overlay |
| `Shift+F2` | Fixar conquista na tela |
| `Shift+F3` | Marcar passo do guia como feito |

O jogo precisa estar em janela ou em tela cheia sem bordas. O programa não injeta nada no jogo e não lê a memória dele. Mesmo assim, em jogos com anti-cheat, confira as regras antes de usar.

## Com controle

Funciona com controles de Xbox 360, One, Series, PS3, PS4 e PS5. O app mostra os botões do seu, e dá para trocar em **Ajustes > Controle**. Só vale com a janela do Platin.ai aberta na frente, nunca durante o jogo.

## Seus dados

- Ficam só no seu PC, em `%APPDATA%\Platify`. Não existe conta nem servidor do Platin.ai.
- O login acontece na página da Steam. O programa não vê sua senha e apaga a sessão da Steam logo depois.
- Ele só lê. Não desbloqueia conquistas.
- Em **Ajustes** dá para baixar uma cópia ou excluir tudo.
- As imagens de fundo vêm da Steam e das lojas da Microsoft e da PlayStation. A da Microsoft recebe o nome do jogo para achar a arte dele.

## Roteiros

Os roteiros de `src/content/roteiros` foram pesquisados por IA e passaram por revisão humana. Cada arquivo traz as fontes usadas. Confira nelas antes de uma escolha sem volta no jogo. A Steam não informa quais conquistas dá para perder: o app só marca as que têm fonte, em `src/content/roteiros`, e diz até quando fazer cada uma. Nos outros jogos, o app monta o roteiro na hora com os dados da Steam, da conquista mais comum à mais rara.

## Traduções

Muitos jogos só têm conquistas em inglês na Steam. As de `src/content/traducoes` foram traduzidas uma a uma por IA. Nas outras, o app traduz a descrição no seu PC, sem mandar nada para a internet, e deixa o nome como está na Steam. A tradução automática pode errar.

Ela usa o motor [Bergamot](https://github.com/browsermt/bergamot-translator) e o modelo inglês-português do [Firefox](https://github.com/mozilla/translations), os dois com licença MPL-2.0.

```bash
npm install
npm test
cd desktop
npm install
npm test
npm run instalador     # sai em desktop/dist
```


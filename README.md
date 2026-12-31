# Platin.ai

App com roteiros e acompanhamento de conquistas para platinar jogos. Suporte parcial aos jogos da Steam.

![Tela inicial com as capas dos jogos e o progresso em cada um](docs/inicio.jpg)

| | |
|---|---|
| ![Página de um jogo, com 52 de 57 conquistas](docs/jogo.jpg) | ![Roteiro de um jogo, dividido em etapas](docs/roteiro.jpg) |
| ![Explorar, com os jogos separados por categoria](docs/explorar.jpg) | ![Platinas, com os jogos em 100%](docs/platinas.jpg) |

## Baixar

Baixe a versão mais recente em [**Releases**](https://github.com/arthurhen-dev/platinai/releases/latest):

- **Windows:** `Instalar.Platify.exe`
- **Mac:** `Platin.ai.Mac.zip` (macOS 13 ou mais recente, processador Apple ou Intel)
- **Android:** `Platin.apk`

Abra o programa e selecione **Conectar minha Steam**.

Na primeira execução, o sistema exibe um aviso, porque o app não tem certificado pago:

- **Windows:** selecione **Mais informações** e, em seguida, **Executar assim mesmo**.
- **Mac:** abra o arquivo baixado e tente abrir o Platin.ai uma vez. Depois, em **Ajustes do Sistema > Privacidade e Segurança**, selecione **Abrir Mesmo Assim**. Quando o app perguntar, aceite movê-lo para a pasta Aplicativos.

O próprio app notifica as novas versões.

Na Steam, defina **Meu perfil** e **Detalhes dos jogos** como públicos em [Privacidade](https://steamcommunity.com/my/edit/settings).

## No celular

O celular acessa o Platin.ai do PC pela mesma rede Wi-Fi. O programa deve estar aberto no computador.

1. No PC, abra **Ajustes > Celular** e ative **Conectar celular**. Se o Windows solicitar, permita o acesso em redes privadas.
2. Aponte a câmera para o código ou abra o app do Android e digite o endereço e os 8 números exibidos na tela.

No iPhone, use o Safari com o mesmo código. A conexão na rede local não é criptografada; use somente em redes confiáveis.

## Discord

Com o Discord aberto no mesmo computador, seu perfil exibe o jogo atual, as conquistas desbloqueadas e a próxima conquista, quando fixada na tela ou escolhida em **Mostrar no jogo**. Para desativar, acesse **Ajustes > Discord**.

## Overlay

| Atalho | Função |
|---|---|
| `Shift+F1` | Abrir/fechar overlay |
| `Shift+F2` | Fixar conquista na tela |
| `Shift+F3` | Concluir passo |

Os atalhos, a notificação de conquista e a posição da conquista fixada são definidos em **Configurações de overlay**.

No Mac, mantenha a tecla `fn` pressionada para usar F1 a F12.

No Windows, o jogo deve estar em janela ou em tela cheia sem bordas. O programa não altera o jogo nem lê a memória dele. Em jogos com anti-cheat, consulte as regras antes de usar.

## Controle

Compatível com controles de Xbox 360, One, Series, PS3, PS4 e PS5. Outros controles de PC também funcionam: na primeira conexão, o app verifica os botões. O app exibe os botões do modelo conectado, que pode ser alterado em **Ajustes > Controle**. O controle funciona somente com a janela do Platin.ai em primeiro plano, nunca durante o jogo.

## Seus dados

- Os dados ficam somente no seu PC, em `%APPDATA%\Platify` (no Mac, `~/Library/Application Support/Platify`). Não há conta nem servidor do Platin.ai.
- O login é feito na página da Steam. O programa não tem acesso à senha e encerra a sessão da Steam em seguida.
- O programa somente lê os dados da Steam. Ele não desbloqueia conquistas.
- Em **Ajustes > Privacidade**, é possível baixar ou excluir os dados. A desinstalação não os remove.
- As imagens de fundo são obtidas da Steam e das lojas da Microsoft e da PlayStation. A loja da Microsoft recebe o nome do jogo para localizar a imagem.

## Roteiros

Os roteiros de `src/content/roteiros`, de 110 jogos, foram pesquisados por IA e passaram por revisão humana. Cada arquivo inclui as fontes; consulte-as antes de uma escolha definitiva no jogo.

A Steam não informa quais conquistas podem ser perdidas. O app marca como perdíveis somente as que têm fonte e indica o prazo de cada uma. Nos demais jogos, o roteiro é gerado com os dados da Steam, da conquista mais comum à mais rara.

## Traduções

Muitos jogos têm conquistas somente em inglês na Steam. As de `src/content/traducoes` foram traduzidas individualmente por IA. Nas demais, o app traduz a descrição no próprio PC, sem envio de dados, e mantém o nome original. A tradução automática pode conter erros.

A tradução usa o motor [Bergamot](https://github.com/browsermt/bergamot-translator) e o modelo inglês-português do [Firefox](https://github.com/mozilla/translations), ambos sob a licença MPL-2.0.

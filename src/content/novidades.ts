import notes from "../../desktop/novidades.json";

/** Mudança que dá para ver. `image` fica em public/novidades/<versão>/. */
export interface Change {
  title: string;
  text: string;
  image: string;
}
export interface News {
  version: string;
  changes: Change[];
  /** O resto, só em texto */
  more: string[];
}

/**
 * Só entra aqui a versão que mudou o visual, com um print de cada mudança.
 * As outras mostram a lista de desktop/novidades.json, sem imagem.
 */
const VISUAL: Record<string, Omit<News, "version">> = {
  "1.6.0": {
    changes: [
      { title: "A próxima conquista, sem rolar", text: "Abriu o jogo, ela já aparece ao lado do progresso, com o jeito de fazer.", image: "jogo.webp" },
      { title: "O Início também mostra", text: "Embaixo do nome do jogo fica o que tentar agora. Clique para abrir.", image: "inicio.webp" },
      { title: "Mais capas em tela grande", text: "Em um monitor de 2560 cabem 9 capas por linha, no lugar de 6.", image: "biblioteca.webp" },
      { title: "Arraste para mudar a ordem", text: "Na Lista, um botão só no lugar das setas. Tirou um jogo sem querer? Toque em Desfazer.", image: "lista.webp" },
      { title: "Ajustes em duas colunas", text: "Tudo mais perto, com a chave de notificar conquistas junto.", image: "ajustes.webp" },
      { title: "XCaixa com os nomes", text: "O nome de cada jogo e de cada aba fica sempre escrito.", image: "xcaixa.webp" },
    ],
    more: [
      "O aviso de conquista ficou mais confiável, e o app mostra quando ele está desligado",
      "Voltar devolve a Biblioteca e as Conquistas com o filtro e a busca que você deixou",
      "Explorar busca enquanto você digita",
      "Letras e espaços iguais em todas as telas",
    ],
  },
  "1.5.3": {
    changes: [
      { title: "Nome do jogo em roxo", text: "No tema claro, o nome se destaca e dá para ler em cima de qualquer imagem.", image: "nome.webp" },
    ],
    more: ["No Início, o fundo não fica mais forte demais depois de passar por vários jogos", "O topo da tela não tem mais uma faixa atrás do relógio"],
  },
  "1.5.2": {
    changes: [
      { title: "Fundo junto com a capa", text: "No Início, a imagem de trás começa a mudar no mesmo instante em que as capas giram.", image: "fundo.webp" },
      { title: "Logo da Steam", text: "Em Ajustes, ao lado da sua conta.", image: "steam.webp" },
    ],
    more: ["Passando rápido pelos jogos, o fundo acompanha cada um", "Vale também nos temas Locadora e Fliperama"],
  },
  "1.5.0": {
    changes: [
      { title: "O jogo escolhido se acende", text: "Com o controle, a capa vem para a frente e se ilumina com as próprias cores. As vizinhas escurecem.", image: "destaque.webp" },
      { title: "Brilho nos platinados", text: "Pare em um platinado com o controle e o brilho passa por ele, como já era com o mouse.", image: "brilho.webp" },
    ],
    more: [
      "A capa inclina para o lado em que você anda com o controle",
      "A página desliza até o que você escolheu, sem pular",
      "O botão escolhido afunda quando você aperta",
    ],
  },
  "1.4.0": {
    changes: [
      { title: "Botão Jogar", text: "Na página do jogo, abre o jogo pela Steam.", image: "jogar.webp" },
      { title: "Controle em todas as telas", text: "O foco desce a página inteira, sem travar. LB e RB trocam as abas do app, LT e RT trocam Roteiro e Conquistas.", image: "controle.webp" },
      { title: "Setas mais limpas", text: "No Início, só a seta, sem fundo. Com o controle em uso, elas somem.", image: "setas.webp" },
    ],
    more: [
      "F11 põe o app em tela cheia",
      "No controle, o botão do meio volta ao Início, e o Back abre os Ajustes",
      "Com o controle, dá para trocar o tema e o desenho dos botões em Ajustes",
      "No roteiro, dá para passar pelas etapas sem abrir cada uma",
    ],
  },
  "1.3.3": {
    changes: [],
    more: ["No Início, as capas giram lisas, por mais rápido que você clique"],
  },
  "1.3.2": {
    changes: [
      { title: "Voltar mais perto", text: "O botão desceu do canto para o meio da imagem, junto do nome do jogo.", image: "voltar.webp" },
    ],
    more: ["Clicar rápido não abre mais um jogo sem querer", "Ao rolar a página, o Voltar continua no topo"],
  },
  "1.3.1": {
    changes: [
      { title: "Página do jogo", text: "Os botões e as abas aparecem inteiros assim que você abre, sem a barra de baixo na frente.", image: "jogo.webp" },
      { title: "Botões e filtros iguais", text: "Mesmo tamanho e formato no app todo. Filtro com zero jogos não aparece mais.", image: "biblioteca.webp" },
      { title: "Ajustes mais fáceis de achar", text: "O nome de cada parte fica à esquerda, com as opções ao lado.", image: "ajustes.webp" },
    ],
    more: [
      "O texto some antes de passar atrás da barra de baixo e do botão Voltar",
      "Na Lista minimizada, clicar em qualquer parte da linha abre o jogo",
      "No celular, botões maiores para o dedo",
    ],
  },
  "1.3.0": {
    changes: [
      { title: "Janela nova", text: "A imagem do jogo vai até o topo, sem borda, e os botões da janela ficaram menores.", image: "janela.webp" },
      { title: "Platinados na frente", text: "Seus jogos em 100% abrem a Biblioteca, em destaque.", image: "platinados.webp" },
      { title: "Tema claro em lilás", text: "Menos branco na tela, e a imagem do jogo aparece de verdade.", image: "claro.webp" },
      { title: "Perdíveis com prazo", text: "Nos 70 jogos pesquisados, cada conquista que dá para perder diz até quando fazer.", image: "perdiveis.webp" },
      { title: "Os botões do seu controle", text: "Xbox 360, One, Series, PS3, PS4 e PS5. O app reconhece sozinho, e dá para trocar em Ajustes.", image: "controle.webp" },
      { title: "Lista minimizada", text: "“Minimizar todos” põe os jogos em duas colunas finas, e cabem muito mais na tela.", image: "lista.webp" },
    ],
    more: [
      "30 jogos novos com roteiro pesquisado, como Icarus, God of War Ragnarök, The Last of Us, Far Cry 5 e a demo de The Joy of Creation",
      "Mais 819 jogos no Explorar, agora com 2.550",
      "Capa oficial nos jogos que apareciam sem pôster",
      "Teclado na tela para buscar com o controle",
      "Botão Voltar alinhado com o topo em todas as telas",
      "No tema XCaixa, o perfil fica no canto direito",
      "Versão nova aparece em uma faixa no topo do app",
    ],
  },
};

const parts = (v: string) => v.split(".").map(Number);
/** A versão `a` é mais nova que a `b`. */
export function newer(a: string, b: string) {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** Tudo o que mudou depois de `from`, até `to`. Sem `from`, só a versão `to`. */
export function newsSince(from: string | null, to: string): News[] {
  const all = notes as Record<string, string[]>;
  return Object.keys(all)
    .filter((v) => (from ? newer(v, from) && !newer(v, to) : v === to))
    .sort((a, b) => (newer(a, b) ? -1 : 1))
    .map((version) => ({ version, ...(VISUAL[version] ?? { changes: [], more: all[version] }) }));
}

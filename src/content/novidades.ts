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
  "1.7.5": {
    changes: [
      { title: "40 roteiros novos", text: "Passo a passo de cada conquista, com as perdíveis e seus prazos.", image: "roteiros.webp" },
      { title: "Seleção com o controle", text: "O item selecionado cresce e se ilumina, em todos os temas.", image: "controle.webp" },
    ],
    more: ["Atualizações mais rápidas: apenas o que mudou é baixado"],
  },
  "1.7.2": {
    changes: [
      { title: "Tema Estação refeito", text: "A imagem do jogo selecionado ocupa a tela, com as capas na parte inferior.", image: "inicio.webp" },
      { title: "Capas horizontais grandes", text: "Na Biblioteca, em Explorar e em Platinas, com os detalhes no jogo selecionado.", image: "biblioteca.webp" },
      { title: "Página do jogo", text: "Progresso e próxima conquista em painéis sobre a imagem.", image: "jogo.webp" },
      { title: "Roteiro e conquistas", text: "Reunidos em um único painel, com abas.", image: "conquistas.webp" },
    ],
    more: ["Barra superior translúcida, com a aba aberta iluminada", "O fundo acompanha as cores do jogo selecionado"],
  },
  "1.7.1": {
    changes: [
      { title: "Tema Vapor refeito", text: "Menu lateral, barra superior com busca e notificações, sem imagem de fundo.", image: "inicio.webp" },
      { title: "Biblioteca em grade", text: "Capas horizontais, com progresso, tempo de jogo e status.", image: "biblioteca.webp" },
      { title: "Biblioteca em lista", text: "Selecione uma coluna para ordenar.", image: "lista.webp" },
      { title: "Página do jogo em painéis", text: "Progresso, conquistas, filtros, ordenação e estatísticas.", image: "jogo.webp" },
    ],
    more: ["Ajustes com índice lateral no tema Vapor"],
  },
  "1.7.0": {
    changes: [
      { title: "Controle de PC", text: "Perfil próprio, com verificação dos botões na primeira conexão.", image: "controle.webp" },
      { title: "Conquista fixada", text: "Escolha o tamanho e qualquer posição na tela.", image: "fixada.webp" },
      { title: "Tema Estação", text: "Azul-noite, com os jogos em uma linha na parte inferior.", image: "estacao.webp" },
      { title: "Tema Vapor", text: "Biblioteca na lateral e medidor de progresso.", image: "vapor.webp" },
      { title: "Tema Branco", text: "Fundo branco com gradiente roxo.", image: "branco.webp" },
      { title: "XCaixa", text: "Barra de progresso em todas as capas.", image: "xcaixa.webp" },
      { title: "HowLongToBeat", text: "Consulte o tempo de cada jogo a partir da página dele.", image: "tempo.webp" },
    ],
    more: ["Navegação corrigida em controles de PC", "O jogo selecionado é mantido ao retornar à lista com o controle"],
  },
  "1.6.7": {
    changes: [{ title: "Controles de PC", text: "Mais modelos reconhecidos. Nos demais, configure os botões em Ajustes.", image: "controle.webp" }],
    more: ["LB e RB (L1 e R1) corrigidos nesses controles"],
  },
  "1.6.4": {
    changes: [
      { title: "XCaixa só com as capas", text: "A porcentagem aparece com o brilho no jogo selecionado.", image: "xcaixa.webp" },
      { title: "Ajustes em uma coluna", text: "Opções na vertical, com textos mais diretos.", image: "ajustes.webp" },
      { title: "Listas na vertical", text: "Lista, Conquistas, Roteiro e Estatísticas em uma única coluna.", image: "conquistas.webp" },
    ],
    more: [],
  },
  "1.6.0": {
    changes: [
      { title: "Próxima conquista em destaque", text: "Exibida ao lado do progresso, com as instruções.", image: "jogo.webp" },
      { title: "Mais capas por linha", text: "Até 9 capas por linha em monitores grandes.", image: "biblioteca.webp" },
      { title: "Lista com ordem livre", text: "Arraste os jogos para reordenar. Remoções podem ser desfeitas.", image: "lista.webp" },
      { title: "Ajustes em duas colunas", text: "Inclui a opção de notificar conquistas.", image: "ajustes.webp" },
      { title: "Nomes no tema XCaixa", text: "Os nomes dos jogos e das abas ficam sempre visíveis.", image: "xcaixa.webp" },
    ],
    more: [
      "Notificações de conquistas mais confiáveis",
      "Filtro e busca mantidos ao voltar para a Biblioteca e as Conquistas",
      "Busca em tempo real no Explorar",
      "Tipografia e espaçamento padronizados",
    ],
  },
  "1.5.3": {
    changes: [
      { title: "Nome do jogo em roxo", text: "Melhor leitura sobre as imagens no tema claro.", image: "nome.webp" },
    ],
    more: ["Intensidade do fundo corrigida no Início", "Faixa atrás do relógio removida"],
  },
  "1.5.2": {
    changes: [
      { title: "Fundo sincronizado com a capa", text: "A imagem de fundo do Início muda junto com o jogo selecionado.", image: "fundo.webp" },
      { title: "Logo da Steam", text: "Exibido em Ajustes, junto da conta conectada.", image: "steam.webp" },
    ],
    more: ["Disponível também nos temas Locadora e Fliperama"],
  },
  "1.5.0": {
    changes: [
      { title: "Destaque do jogo selecionado", text: "Com o controle, a capa selecionada avança e recebe iluminação própria.", image: "destaque.webp" },
      { title: "Brilho nos platinados", text: "O efeito também é exibido na navegação por controle.", image: "brilho.webp" },
    ],
    more: [
      "Capa inclinada na direção da navegação",
      "Rolagem suave até o item selecionado",
      "Resposta visual ao pressionar botões",
    ],
  },
  "1.4.0": {
    changes: [
      { title: "Botão Jogar", text: "Abre o jogo pela Steam, a partir da página do jogo.", image: "jogar.webp" },
      { title: "Controle em todas as telas", text: "LB e RB alternam as abas do app. LT e RT alternam Roteiro e Conquistas.", image: "controle.webp" },
      { title: "Setas de navegação", text: "Novo desenho no Início. Ocultas durante o uso do controle.", image: "setas.webp" },
    ],
    more: [
      "Tela cheia com F11",
      "Botão central do controle abre o Início; Back abre Ajustes",
      "Tema e botões do controle configuráveis pelo controle",
      "Navegação pelas etapas do roteiro sem expandi-las",
    ],
  },
  "1.3.3": {
    changes: [],
    more: ["Animação das capas mais fluida no Início"],
  },
  "1.3.2": {
    changes: [
      { title: "Botão Voltar", text: "Reposicionado junto ao nome do jogo.", image: "voltar.webp" },
    ],
    more: ["Abertura acidental de jogos corrigida", "Botão Voltar fixo ao rolar a página"],
  },
  "1.3.1": {
    changes: [
      { title: "Página do jogo", text: "Botões e abas visíveis ao abrir a página.", image: "jogo.webp" },
      { title: "Botões e filtros padronizados", text: "Mesmo tamanho e formato em todo o app.", image: "biblioteca.webp" },
      { title: "Ajustes reorganizados", text: "Seções identificadas, com as opções ao lado.", image: "ajustes.webp" },
    ],
    more: [
      "Sobreposição de texto na barra inferior corrigida",
      "Linha inteira clicável na Lista minimizada",
      "Botões maiores no celular",
    ],
  },
  "1.3.0": {
    changes: [
      { title: "Nova janela", text: "Imagem até o topo, sem borda, com botões menores.", image: "janela.webp" },
      { title: "Platinados em destaque", text: "Exibidos no início da Biblioteca.", image: "platinados.webp" },
      { title: "Tema claro em lilás", text: "Menos branco e mais destaque para as imagens.", image: "claro.webp" },
      { title: "Perdíveis com prazo", text: "Prazo de cada conquista perdível em 70 jogos.", image: "perdiveis.webp" },
      { title: "Botões do controle", text: "Xbox 360, One, Series, PS3, PS4 e PS5, com detecção automática.", image: "controle.webp" },
      { title: "Lista minimizada", text: "Mais jogos visíveis, em duas colunas.", image: "lista.webp" },
    ],
    more: [
      "30 novos roteiros, incluindo Icarus, God of War Ragnarök, The Last of Us e Far Cry 5",
      "2.550 jogos no Explorar",
      "Capas oficiais adicionadas",
      "Teclado virtual para busca com o controle",
      "Botão Voltar padronizado em todas as telas",
      "Perfil no canto direito no tema XCaixa",
      "Aviso de nova versão no topo do app",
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

/** Atualização pequena não entra em desktop/novidades.json: o app abre direto no Início. */
export const hasNews = (version: string) => version in notes;

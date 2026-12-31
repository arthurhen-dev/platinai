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
 * Tema ou tela que mudou de novo: apague a entrada antiga e a pasta dela, porque as imagens vão dentro do instalador.
 */
const VISUAL: Record<string, Omit<News, "version">> = {
  "1.9.0": {
    changes: [
      { title: "Discord Rich Presence", text: "O jogo atual, as conquistas e a próxima conquista fixada aparecem no seu perfil do Discord. Para desativar, acesse Ajustes > Discord.", image: "discord.webp" },
      { title: "Perfil (beta)", text: "Seus jogos, sua biblioteca e suas platinas em uma página. Para abrir, selecione sua foto.", image: "perfil.webp" },
    ],
    more: [],
  },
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

import type { Facts, Guide, PlatinumGuide } from "../types";

/**
 * Dados de demonstração. Todos os jogos, conquistas e guias abaixo são FICTÍCIOS,
 * de propósito: assim nenhum dado inventado pode ser confundido com um jogo real.
 */
export interface DemoAchievement {
  apiName: string;
  name: string;
  description: string | null;
  hidden: boolean;
  percent: number;
  facts?: Partial<Facts>;
  guide?: Omit<Guide, "status" | "sources" | "updatedAt">;
}
export interface DemoGame {
  appId: number;
  name: string;
  minutes: number;
  recent: number;
  /** dias desde a última sessão; null = nunca jogado */
  lastPlayed: number | null;
  /** quantas conquistas, na ordem da lista, já foram desbloqueadas */
  unlocked: number;
  /** dias atrás da primeira e da última conquista */
  span: [number, number];
  favorite?: boolean;
  pinned?: boolean;
  noAchievements?: boolean;
  achievements: DemoAchievement[];
}

type Line = [name: string, description: string | null, percent: number, extra?: Partial<Pick<DemoAchievement, "facts" | "guide">>];
const build = (lines: Line[]): DemoAchievement[] =>
  lines.map(([name, description, percent, extra], i) => ({
    apiName: `DEMO_${String(i + 1).padStart(2, "0")}`,
    name,
    description,
    hidden: description === null,
    percent,
    ...extra,
  }));

export const DEMO_GAMES: DemoGame[] = [
  {
    appId: 900001,
    name: "O Último Cartógrafo",
    minutes: 2310,
    recent: 412,
    lastPlayed: 0,
    unlocked: 9,
    span: [61, 1],
    favorite: true,
    achievements: build([
      ["Tinta fresca", "Conclua o prólogo.", 91.4],
      ["Primeiro litoral", "Conclua o capítulo 1.", 78.2],
      ["Bússola quebrada", "Conclua o capítulo 2.", 63.9],
      ["Mãos sujas de nanquim", "Desenhe 10 mapas.", 58.1],
      ["Travessia", "Conclua o capítulo 3.", 49.7],
      ["Ouvido atento", "Ouça uma história em cada taverna.", 34.5],
      ["Contrabandista", "Conclua 5 contratos do porto.", 31.2],
      ["Sem olhar para trás", "Atravesse o desfiladeiro sem usar a corda.", 22.8],
      ["Escala perfeita", "Termine um mapa com precisão perfeita.", 18.6],
      [
        "Carta para Inês",
        "Entregue a carta selada antes de deixar Porto Velho.",
        9.3,
        {
          facts: { missable: true, category: "side", difficulty: 2, estMinutes: 25, note: "Porto Velho fica inacessível depois do capítulo 4." },
          guide: {
            objective: "Entregar a carta selada a Inês enquanto Porto Velho ainda pode ser visitado.",
            strategy: "Faça a entrega assim que o capítulo 4 começar, antes de falar com o capitão no cais. É essa conversa que encerra a região.",
            steps: [
              "Pegue a carta selada na gaveta da escrivaninha, no sótão da pensão.",
              "Fale com o faroleiro e escolha perguntar sobre Inês.",
              "Vá até a casa azul atrás do mercado de peixes durante a noite.",
              "Entregue a carta sem romper o lacre.",
              "Só depois fale com o capitão no cais.",
            ],
            tips: ["Mantenha um save separado antes de falar com o capitão.", "Se Inês não abrir a porta, espere até a noite na taverna."],
            pitfalls: ["Romper o lacre muda o diálogo e a conquista não é liberada."],
            warnings: ["Falar com o capitão no cais encerra Porto Velho pelo resto da partida."],
            difficulty: 2,
            estMinutes: 25,
            missable: true,
            online: false,
          },
        },
      ],
      ["Atlas completo", "Encontre todos os 48 marcos do mapa.", 7.1, { facts: { missable: false, category: "collectible", difficulty: 3, estMinutes: 360 } }],
      ["Diário do avô", "Reúna todas as páginas do diário.", 6.4, { facts: { missable: true, category: "collectible", note: "Duas páginas ficam em Porto Velho." } }],
      ["Fim do mundo", "Conclua o capítulo 6.", 27.3],
      ["Outra margem", null, 11.9],
      ["Mapa sem erros", "Termine a história em menos de 12 horas.", 3.2],
      ["Cartógrafo-mor", "Desbloqueie todas as outras conquistas.", 1.8],
    ]),
  },
  {
    appId: 900002,
    name: "Catacumbas de Vidro",
    minutes: 4120,
    recent: 188,
    lastPlayed: 2,
    unlocked: 11,
    span: [140, 4],
    achievements: build([
      ["Primeiro estilhaço", "Vença o Guardião do Limiar.", 72.6],
      ["Lâmina de quartzo", "Melhore uma arma ao nível 5.", 66.0],
      ["Descida", "Conclua o ato I.", 54.8],
      ["Eco dos mortos", "Leia 10 epitáfios.", 51.3],
      ["Reflexo", "Apare 50 ataques.", 44.1],
      ["Rainha opaca", "Vença a Rainha Opaca.", 38.7],
      ["Vitral", "Conclua o ato II.", 33.5],
      ["Pacto", "Junte-se a um dos três juramentos.", 29.9],
      ["Forja fria", "Melhore uma arma ao nível máximo.", 24.4],
      ["Sangue no cristal", "Vença um invasor em uma partida online.", 19.2],
      ["Abismo", "Conclua o ato III.", 21.7],
      ["Mãos vazias", "Vença qualquer chefe sem usar armas.", 8.8],
      ["Três juramentos", "Complete os três juramentos.", 5.5, { facts: { missable: true, category: "side", note: "Cada partida permite um juramento por vez." } }],
      ["Todas as relíquias", "Encontre todas as 32 relíquias.", 4.9],
      ["Intocável", "Vença a Rainha Opaca sem levar dano.", 2.6],
      ["Irmãos de vidro", "Conclua uma masmorra com outros 2 jogadores.", 12.4],
      ["Final verdadeiro", null, 10.1],
      ["Alma translúcida", "Obtenha todas as conquistas.", 1.4],
    ]),
  },
  {
    appId: 900003,
    name: "Circuito Serra Azul",
    minutes: 1675,
    recent: 240,
    lastPlayed: 1,
    unlocked: 10,
    span: [48, 1],
    achievements: build([
      ["Carteira provisória", "Conclua o tutorial.", 88.3],
      ["Pole position", "Largue em primeiro.", 70.4],
      ["Curva da Ferradura", "Vença a primeira copa.", 61.1],
      ["Pista molhada", "Vença uma corrida na chuva.", 52.7],
      ["Garagem cheia", "Compre 10 carros.", 43.0],
      ["Vácuo", "Ultrapasse 5 carros em uma volta.", 40.2],
      ["Descida da serra", "Vença todas as etapas de descida.", 28.6],
      ["Oficina própria", "Instale todas as melhorias em um carro.", 25.5],
      ["Rivalidade", "Vença 10 corridas online.", 14.3],
      ["Sem arranhões", "Termine uma copa sem sofrer danos.", 11.7],
      ["Colecionador", "Colete todos os 24 carros.", 9.0],
      ["Volta perfeita", "Complete uma volta perfeita em cada pista.", 5.8],
      ["Comboio", "Corra com 7 amigos na mesma sala.", 4.4],
      ["Lenda da serra", "Vença o campeonato na dificuldade máxima.", 3.9],
    ]),
  },
  {
    appId: 900004,
    name: "Ferrugem e Sal",
    minutes: 3340,
    recent: 0,
    lastPlayed: 19,
    unlocked: 7,
    span: [210, 21],
    achievements: build([
      ["Casco furado", "Sobreviva à primeira noite.", 83.9],
      ["Água doce", "Construa um destilador.", 71.2],
      ["Farol aceso", "Repare o farol leste.", 47.6],
      ["Mergulho livre", "Alcance 60 metros de profundidade.", 39.3],
      ["Horta de convés", "Colha 100 vegetais.", 30.8],
      ["Maré de sorte", "Pesque um peixe lendário.", 26.1],
      ["Motor a vapor", "Construa o motor a vapor.", 23.4],
      ["Naufrágios", "Encontre todos os 15 naufrágios.", 10.6],
      ["Cem dias", "Sobreviva 100 dias seguidos.", 8.2],
      ["Tripulação", "Sobreviva 10 dias com 3 amigos.", 7.7],
      ["Mar calmo", "Conclua o modo história.", 15.9],
      ["Sem terra à vista", "Sobreviva 30 dias sem pisar em terra firme.", 3.3],
    ]),
  },
  {
    appId: 900005,
    name: "Vale das Lanternas",
    minutes: 5210,
    recent: 0,
    lastPlayed: 34,
    unlocked: 12,
    span: [400, 34],
    favorite: true,
    pinned: true,
    achievements: build([
      ["Primeira colheita", "Colha sua primeira abóbora.", 94.0],
      ["Vizinhança", "Converse com todos os moradores.", 68.5],
      ["Festival das luzes", "Participe do festival de outono.", 55.2],
      ["Celeiro novo", "Construa o celeiro.", 50.9],
      ["Mel e cera", "Produza 50 potes de mel.", 36.7],
      ["Melhor amigo", "Alcance amizade máxima com um morador.", 41.8],
      ["Pescador", "Pesque todas as espécies de peixe.", 17.3],
      ["Museu do vale", "Reúna todos os artefatos do museu.", 13.6],
      ["Ano dourado", "Conclua o terceiro ano.", 28.4],
      ["Receitas da avó", "Cozinhe todas as receitas.", 9.7],
      ["Lanterneiro", "Acenda todas as lanternas do vale.", 8.1],
      ["Lar", "Desbloqueie todas as conquistas.", 5.2],
    ]),
  },
  {
    appId: 900006,
    name: "Protocolo Aurora",
    minutes: 985,
    recent: 0,
    lastPlayed: 76,
    unlocked: 9,
    span: [96, 76],
    pinned: true,
    achievements: build([
      ["Inicialização", "Conclua a câmara 1.", 89.7],
      ["Paridade", "Conclua a câmara 10.", 62.3],
      ["Laço infinito", "Fique preso em um laço por um minuto.", 45.5],
      ["Otimizador", "Resolva uma câmara com menos de 5 movimentos.", 32.9],
      ["Sem dicas", "Conclua o capítulo 3 sem usar dicas.", 27.0],
      ["Assistente dedicada", "Encontre todos os 12 terminais.", 21.4],
      ["Curto-circuito", "Conclua a câmara 40 em menos de 2 minutos.", 12.2],
      ["Aurora", null, 38.8],
      ["Protocolo encerrado", "Complete 100% de conclusão.", 7.9],
    ]),
  },
  {
    appId: 900007,
    name: "Maré Baixa",
    minutes: 410,
    recent: 0,
    lastPlayed: 118,
    unlocked: 6,
    span: [120, 118],
    achievements: build([
      ["Chegada", "Conclua o prólogo.", 92.8],
      ["Cartas na areia", "Encontre todas as cartas.", 40.1],
      ["Verdades", "Conte a verdade para Tomás.", 57.4],
      ["Silêncio", "Fique em silêncio no jantar.", 33.6],
      ["Maré cheia", "Conclua a história.", 64.9],
      ["Voltar", "Termine o epílogo.", 48.2],
    ]),
  },
  {
    appId: 900008,
    name: "Órbita Nove",
    minutes: 1890,
    recent: 65,
    lastPlayed: 5,
    unlocked: 5,
    span: [88, 9],
    achievements: build([
      ["Decolagem", "Complete sua primeira missão.", 80.6],
      ["Gravidade zero", "Derrote 100 drones.", 69.9],
      ["Setor 3", "Alcance o setor 3.", 48.8],
      ["Arsenal", "Desbloqueie 20 armas.", 35.1],
      ["Setor 6", "Alcance o setor 6.", 22.0],
      ["Nona órbita", "Conclua a campanha.", 13.5],
      ["Casco de papel", "Vença o setor 3 sem levar dano.", 6.0],
      ["Velocidade da luz", "Termine a campanha em menos de 45 minutos.", 2.9],
      ["Todos os pilotos", "Desbloqueie todos os 8 pilotos.", 7.2],
      ["Colisão", "Vença 3 partidas seguidas no modo pesadelo.", 1.9],
    ]),
  },
  {
    appId: 900009,
    name: "Turno da Madrugada",
    minutes: 740,
    recent: 95,
    lastPlayed: 3,
    unlocked: 4,
    span: [30, 6],
    achievements: build([
      ["Crachá novo", "Conclua o primeiro turno.", 76.5],
      ["Luz de emergência", "Religue o gerador.", 59.6],
      ["Não olhe", "Escape do corredor B.", 42.9],
      ["Hora extra", "Sobreviva a 10 turnos.", 27.7],
      ["Equipe unida", "Conclua um turno com 3 amigos sem perder ninguém.", 16.8],
      ["Funcionário do mês", "Conclua um turno sem morrer na dificuldade pesadelo.", 5.1],
      ["Câmeras", "Encontre todas as fitas de segurança.", 11.3],
      ["O que há no subsolo", null, 14.0],
    ]),
  },
  {
    appId: 900010,
    name: "Reino em Miniatura",
    minutes: 95,
    recent: 0,
    lastPlayed: 160,
    unlocked: 1,
    span: [160, 160],
    achievements: build([
      ["Fundação", "Construa sua primeira vila.", 86.1],
      ["Colheita real", "Acumule 10.000 grãos.", 45.8],
      ["Muralha", "Resista a um cerco.", 37.4],
      ["Diplomata", "Assine paz com todos os reinos.", 12.7],
      ["Dinastia", "Conclua a campanha.", 9.9],
      ["Rei de bolso", "Vença uma partida ranqueada.", 6.8],
      ["Maravilhas", "Construa todas as maravilhas.", 4.0],
    ]),
  },
  {
    appId: 900011,
    name: "Sinal Perdido",
    minutes: 0,
    recent: 0,
    lastPlayed: null,
    unlocked: 0,
    span: [0, 0],
    achievements: build([
      ["Estática", "Conclua o episódio 1.", 74.7],
      ["Frequência", "Sintonize todas as estações.", 26.3],
      ["Transmissão", "Conclua o episódio 5.", 41.5],
      ["Ruído branco", "Descubra todos os segredos.", 8.5],
    ]),
  },
  {
    appId: 900012,
    name: "Estação Polar",
    minutes: 0,
    recent: 0,
    lastPlayed: null,
    unlocked: 0,
    span: [0, 0],
    achievements: build([
      ["Primeiro inverno", "Sobreviva 7 dias.", 67.2],
      ["Aquecimento", "Mantenha a base a 20 graus por 3 dias.", 38.0],
      ["Pesquisa", "Reúna todos os documentos.", 14.9],
      ["Resgate", "Conclua a campanha.", 19.8],
      ["Sozinho no gelo", "Conclua a campanha com morte permanente.", 2.2],
    ]),
  },
  {
    appId: 900013,
    name: "Corda Bamba",
    minutes: 1120,
    recent: 0,
    lastPlayed: 27,
    unlocked: 7,
    span: [70, 27],
    achievements: build([
      ["Primeiro passo", "Conclua o mundo 1.", 81.0],
      ["Equilíbrio", "Fique parado por 30 segundos.", 56.6],
      ["Vento lateral", "Conclua o mundo 2.", 53.3],
      ["Trapezista", "Encadeie 10 saltos seguidos.", 29.4],
      ["Lona rasgada", "Conclua o mundo 3.", 36.2],
      ["Aplausos", "Consiga nota S em 5 fases.", 20.7],
      ["Sem rede", "Conclua um mundo sem morrer.", 10.9],
      ["Grande final", "Conclua o mundo 5.", 18.1],
    ]),
  },
  {
    appId: 900014,
    name: "Arena Bruta",
    minutes: 640,
    recent: 0,
    lastPlayed: 52,
    unlocked: 0,
    span: [0, 0],
    noAchievements: true,
    achievements: [],
  },
];

export const DEMO_PLATINUM: Record<number, Omit<PlatinumGuide, "status" | "sources" | "updatedAt">> = {
  900001: {
    summary:
      "Uma partida completa basta, desde que você resolva tudo em Porto Velho antes do fim do capítulo 4. O que sobra é coleta livre no mapa e uma segunda partida rápida para o limite de tempo.",
    playthroughs: 2,
    estHours: 45,
    stages: [
      {
        title: "História até o capítulo 3",
        body: "Avance sem pressa e desenhe todo mapa que aparecer. Pare em cada taverna do caminho para ouvir as histórias.",
        achievements: ["DEMO_01", "DEMO_02", "DEMO_03", "DEMO_04", "DEMO_05", "DEMO_06"],
        warnings: [],
      },
      {
        title: "Porto Velho, antes de falar com o capitão",
        body: "Entregue a carta de Inês, faça os contratos do porto e pegue as duas páginas do diário: uma no sótão da pensão e outra na torre do faroleiro.",
        achievements: ["DEMO_07", "DEMO_10", "DEMO_12"],
        warnings: ["Conversar com o capitão no cais fecha a região para sempre nesta partida."],
      },
      {
        title: "Desafios de travessia",
        body: "Volte ao desfiladeiro com a bota de feltro e refaça a travessia sem corda. Aproveite o mapa curto da enseada para buscar a precisão perfeita.",
        achievements: ["DEMO_08", "DEMO_09"],
        warnings: [],
      },
      {
        title: "Fim da história",
        body: "Conclua os capítulos 5 e 6. Na última escolha, siga pela margem oposta.",
        achievements: ["DEMO_13", "DEMO_14"],
        warnings: [],
      },
      {
        title: "Limpeza do mapa",
        body: "Com a história concluída, viaje livremente e marque os 48 marcos.",
        achievements: ["DEMO_11"],
        warnings: [],
      },
      {
        title: "Partida rápida",
        body: "Comece uma nova partida, pule os diálogos e ignore as atividades opcionais. A última conquista vem junto.",
        achievements: ["DEMO_15", "DEMO_16"],
        warnings: ["O tempo conta mesmo com o jogo pausado no mapa."],
      },
    ],
  },
};

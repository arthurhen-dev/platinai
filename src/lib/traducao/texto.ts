/**
 * O tradutor que vai no programa é pequeno e foi treinado em textos comuns. Aqui ele ganha o jeito das conquistas:
 * o texto em inglês é preparado antes e os vícios da tradução são corrigidos depois.
 */

const EN = new Set("the with your you and without of all every any from when while after before using their his her its for this that by into other another each more than least one single at an is are be has have not or".split(" "));
const PT = new Set("de da do dos das em na no nas nos um uma com sem para por seu sua seus suas todos todas o os e ou que ao você não até mais cada pelo pela qualquer".split(" "));
const words = (text: string) => text.toLowerCase().match(/[a-zà-úç']+/g) ?? [];
const count = (text: string, set: Set<string>) => words(text).filter((w) => set.has(w)).length;

/** Quais textos estão em inglês. O jogo inteiro ajuda a decidir os curtos demais, como "Kill 10 bears". */
export function inEnglish(texts: (string | null)[]): boolean[] {
  const whole = texts.filter(Boolean).join(" . ");
  const [en, pt] = [count(whole, EN), count(whole, PT)];
  const game = en > 0 && en > pt * 3;
  return texts.map((t) => {
    // Letra que o inglês não usa. O "é" aparece em nomes, como "café".
    if (!t || !/[a-z]{3}/i.test(t) || /[à-èê-úç¿¡ß]/i.test(t)) return false;
    const [a, b] = [count(t, EN), count(t, PT)];
    return game ? b <= a || b <= 1 : a >= 2 && b === 0;
  });
}

/** Verbo em inglês que abre a descrição → a ordem em português */
const ORDERS: Record<string, string> = {
  kill: "Mate", defeat: "Derrote", beat: "Vença", complete: "Complete", finish: "Termine", win: "Vença", get: "Consiga", obtain: "Obtenha", acquire: "Obtenha", earn: "Ganhe", collect: "Colete", find: "Encontre",
  discover: "Descubra", unlock: "Desbloqueie", reach: "Alcance", survive: "Sobreviva", use: "Use", build: "Construa", craft: "Fabrique", make: "Faça", create: "Crie", save: "Salve", rescue: "Resgate", destroy: "Destrua",
  escape: "Escape", play: "Jogue", open: "Abra", buy: "Compre", sell: "Venda", eat: "Coma", drink: "Beba", cook: "Cozinhe", catch: "Pegue", capture: "Capture", hit: "Acerte", shoot: "Atire", throw: "Arremesse", heal: "Cure",
  revive: "Reviva", upgrade: "Melhore", equip: "Equipe", wear: "Vista", visit: "Visite", explore: "Explore", travel: "Viaje", ride: "Cavalgue", drive: "Dirija", fly: "Voe", jump: "Pule", run: "Corra", walk: "Ande", climb: "Escale",
  swim: "Nade", die: "Morra", lose: "Perca", break: "Quebre", smash: "Esmague", crush: "Esmague", burn: "Queime", steal: "Roube", hack: "Invada", solve: "Resolva", learn: "Aprenda", read: "Leia", watch: "Assista", talk: "Fale",
  help: "Ajude", protect: "Proteja", defend: "Defenda", activate: "Ative", summon: "Invoque", cast: "Lance", perform: "Execute", execute: "Execute", place: "Coloque", put: "Coloque", plant: "Plante", harvest: "Colha", dig: "Cave",
  mine: "Minere", research: "Pesquise", join: "Entre", enter: "Entre", leave: "Saia", return: "Volte", start: "Comece", begin: "Comece", deal: "Cause", cause: "Cause", inflict: "Cause", block: "Bloqueie", parry: "Apare", dodge: "Desvie",
  avoid: "Evite", gather: "Junte", hold: "Segure", have: "Tenha", become: "Torne-se", be: "Seja", see: "Veja", witness: "Presencie", receive: "Receba", give: "Dê", donate: "Doe", trade: "Troque", spend: "Gaste", score: "Marque",
  achieve: "Alcance", attain: "Alcance", clear: "Conclua", pass: "Passe", master: "Domine", max: "Leve ao máximo", recruit: "Recrute", hire: "Contrate", tame: "Dome", pet: "Faça carinho em", push: "Empurre", pull: "Puxe",
  cut: "Corte", mow: "Corte", decapitate: "Decapite", impale: "Empale", poison: "Envenene", trap: "Prenda", breach: "Arrombe", arrest: "Prenda", land: "Acerte", fill: "Encha", repair: "Conserte", fix: "Conserte", sleep: "Durma",
  take: "Pegue", bring: "Traga", carry: "Carregue", deliver: "Entregue", send: "Envie", dance: "Dance", expose: "Exponha", restart: "Reinicie", rate: "Avalie", publish: "Publique", host: "Organize", attend: "Compareça a", change: "Mude",
  customize: "Personalize", purchase: "Compre", invest: "Invista", level: "Suba de nível", hunt: "Cace", fish: "Pesque", swallow: "Engula", stun: "Atordoe", freeze: "Congele", interrogate: "Interrogue", investigate: "Investigue",
  choose: "Escolha", select: "Selecione", attach: "Prenda", light: "Acenda", ignite: "Incendeie", trigger: "Acione", set: "Coloque", turn: "Transforme", trick: "Engane", recover: "Recupere", launch: "Lance", raise: "Aumente", ascend: "Ascenda",
};

const IRREGULAR: Record<string, string> = {
  ter: "tenha", obter: "obtenha", manter: "mantenha", deter: "detenha", conter: "contenha", fazer: "faça", refazer: "refaça", trazer: "traga", ver: "veja", ler: "leia", ser: "seja", estar: "esteja", ir: "vá", dar: "dê", vir: "venha",
  pôr: "ponha", expor: "exponha", impor: "imponha", perder: "perca", poder: "possa", dizer: "diga", conseguir: "consiga", seguir: "siga", perseguir: "persiga", descobrir: "descubra", cobrir: "cubra", dormir: "durma", fugir: "fuja",
  servir: "sirva", vestir: "vista", ferir: "fira", mentir: "minta", sentir: "sinta", pedir: "peça", impedir: "impeça", ouvir: "ouça", sair: "saia", cair: "caia", atrair: "atraia", construir: "construa", destruir: "destrua", possuir: "possua",
  reunir: "reúna", investir: "invista", divertir: "divirta", subir: "suba", engolir: "engula", passear: "passeie", incendiar: "incendeie",
};
/** Formas de "ele" ou "tu" que o tradutor usa no lugar da ordem, quando não saem direto do infinitivo */
const PRESENT: Record<string, string> = {
  tem: "tenha", obtém: "obtenha", mantém: "mantenha", faz: "faça", traz: "traga", vê: "veja", lê: "leia", é: "seja", vai: "vá", dá: "dê", expõe: "exponha", consegue: "consiga", segue: "siga", descobre: "descubra", dorme: "durma", foge: "fuja",
  serve: "sirva", veste: "vista", sai: "saia", cai: "caia", atrai: "atraia", constrói: "construa", destrói: "destrua", reúne: "reúna", sobe: "suba", engole: "engula", perde: "perca", investe: "invista", passeia: "passeie",
};
const REGULAR = `abrir aceitar acabar acender acertar achar acionar acorrentar adotar adquirir agarrar ajudar alcançar alimentar alterar amarrar andar apanhar aplicar aprender apunhalar armar arremessar arrombar assar assistir assumir atacar atingir atirar ativar
  atordoar atrever aumentar avançar bater beber bloquear brincar cancelar capturar carregar causar cavar caçar chegar chutar colecionar coletar colher colocar combinar começar comer completar comprar concluir condenar congelar conhecer conquistar consertar construir
  consumir contratar controlar converter convencer convocar cortar corrigir correr cozinhar criar cruzar cuidar curar dançar decapitar decifrar defender deixar derreter derrotar derrubar desarmar desativar desbloquear descansar desenterrar desviar devolver dirigir
  disparar dominar domar eliminar emboscar empurrar encontrar encher encolher enfrentar engravidar enganar entrar entregar envenenar enviar equipar esconder escolher escapar escalar esfaquear esmagar espiar esperar estabelecer evitar evoluir executar experimentar
  explodir explorar fabricar falar fechar ferver fisgar forjar fotografar ganhar gastar gravar guardar guiar iluminar infectar iniciar instalar interagir interrogar invadir invocar jogar juntar jurar lançar levantar levar libertar ligar limpar localizar lutar marcar
  matar melhorar mergulhar misturar montar morrer mostrar mover mudar nadar nocautear obedecer observar ocupar oferecer pagar parar participar partir passar pegar perturbar pescar pesquisar pilotar pintar pisar plantar pousar praticar preencher prender preparar
  presenciar produzir proteger provar provocar publicar pular puxar quebrar queimar reabastecer realizar receber recolher reconstruir recrutar recuperar recusar reiniciar remover render reparar repelir reproduzir resgatar resistir resolver responder restaurar
  retornar reviver revelar roubar rolar sabotar sacrificar saltar salvar saquear segurar selecionar silenciar sobreviver soltar somar subjugar tentar terminar testar testemunhar tirar tocar tomar torrar transformar tratar trocar trancar triunfar unir usar utilizar
  vencer vender verificar viajar vingar virar visitar viver voar voltar votar zerar acelerar aniquilar apagar batizar chocar compartilhar cumprir dedicar desafiar destrancar ensinar envolver finalizar furar hospedar instruir interceptar irritar lavar negociar
  perfurar personalizar possuir recarregar regar soprar trair ultrapassar violar`.split(/\s+/);

function order(infinitive: string): string {
  if (IRREGULAR[infinitive]) return IRREGULAR[infinitive];
  const stem = infinitive.slice(0, -2);
  if (infinitive.endsWith("ar")) return `${stem.replace(/c$/, "qu").replace(/g$/, "gu").replace(/ç$/, "c")}e`;
  return `${stem.replace(/c$/, "ç").replace(/g$/, "j")}a`;
}
const FORMS = new Map<string, string>([
  ...Object.entries(PRESENT),
  ...REGULAR.flatMap((v): [string, string][] => [[v.endsWith("ar") ? `${v.slice(0, -2)}a` : `${v.slice(0, -2)}e`, order(v)]]),
  ...Object.keys(IRREGULAR).map((v): [string, string] => [v, order(v)]),
  ...REGULAR.map((v): [string, string] => [v, order(v)]),
]);
const DONE = new Set(FORMS.values());
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Palavras que muitos jogos escrevem com maiúscula só por estilo. Com ela, o tradutor as trata como nome próprio. */
const COMMON = new Set(
  `a an the of on in at to for from with without and or by while when your you any all every each more than less least one two three times time level levels game games map maps mode difficulty easy normal medium hard harder hardest expert nightmare insane suicidal veteran
  victory victories win wins match matches round rounds wave waves kill kills death deaths die head heads headshot headshots limb limbs arms legs feet body torso torsos brains hearts enemy enemies boss bosses player players teammate teammates friend friends weapon weapons item items
  coin coins gold money star stars chapter chapters mission missions quest quests stage stages world worlds bonus secret secrets hidden area areas achievement achievements first single row seconds minutes hours days meters points score record time damage health vehicle vehicles car cars
  long short new old big small own someone's losing using getting taking being playing beating achieve beat complete finish collect find reach unlock get use make play save lose throw smash crush travel cause expose restart rate favorite carry hover reach backflip frontflip double triple`.split(/\s+/),
);

export function prepare(text: string): string {
  let t = text.replace(/\s+/g, " ").trim();
  const long = t.match(/\b[A-Za-z']{4,}\b/g) ?? [];
  if (long.length >= 3 && long.filter((w) => /^[A-Z]/.test(w)).length / long.length > 0.6) {
    t = t.replace(/[A-Za-z']+/g, (w, at: number) => (at > 0 && COMMON.has(w.toLowerCase()) ? w.toLowerCase() : w));
  }
  t = t.replace(/\b(Easy|Normal|Medium|Hard|Expert|Nightmare|Insane|Veteran)( difficulty| mode|er)\b/gi, (m) => m.toLowerCase()).replace(/\bDifficulty\b/g, "difficulty");
  return t
    .replace(/^Beat (?=(the |any |all |every |\d+ )?(main |base |whole |entire )?(game|story|campaign|levels?|chapters?|missions?|maps?|stages?)\b|.*\b(difficulty|mode)\b)/i, "Finish ")
    .replace(/^Beat /i, "Defeat ")
    .replace(/^Clear /i, "Finish ")
    .replace(/^Complete (?!all\b|every\b|each\b|the\b|an?\b|any\b|your\b|\d)/i, "Finish ")
    .replace(/^Max out /i, "Fully upgrade ")
    .replace(/^Get (?=(?:[a-z]+ed|hit|shot|caught|eaten|lost|bitten|beaten|thrown|stuck|run over)\b)/i, "Be ")
    .replace(/\bplaythrough\b/gi, "game")
    .replace(/\bmagazine\b/gi, "ammo clip")
    .replace(/\bw\/ ?/g, "with ")
    .replace(/^[a-z]/, (c) => c.toUpperCase());
}

/** Do português de Portugal, que aparece no treino do tradutor, para o do Brasil */
const BRAZIL: [RegExp, string][] = [
  [/\becrã\b/gi, "tela"], [/\bequipa\b/gi, "equipe"], [/\bequipas\b/gi, "equipes"], [/\bcontigo\b/gi, "com você"], [/\butilizador\b/gi, "usuário"], [/\butilizadores\b/gi, "usuários"], [/\bficheiro\b/gi, "arquivo"], [/\bcomboio\b/gi, "trem"],
  [/\bautocarro\b/gi, "ônibus"], [/\baltifalante\b/gi, "alto-falante"], [/\bcasa de banho\b/gi, "banheiro"], [/\bteu\b/g, "seu"], [/\btua\b/g, "sua"], [/\bteus\b/g, "seus"], [/\btuas\b/g, "suas"], [/[«»]/g, '"'],
];

const first = (text: string) => /^[A-Za-zÀ-ÖØ-öø-ÿ]+/.exec(text)?.[0] ?? "";
const digits = (text: string) => (text.replace(/\d+(?:st|nd|rd|th)\b/gi, "").replace(/\d+[ºª]/g, "").replace(/(\d)[.,](?=\d)/g, "$1").match(/\d+/g) ?? []).sort().join(" ");

/**
 * Quando o tradutor não percebe que a frase é uma ordem ("Defeat Infected Bat" vira "Morcego Infectado de Derrota"),
 * o que vem depois do verbo é traduzido sozinho. Devolve esse resto, ou null quando a frase já saiu bem.
 */
export function missedOrder(source: string, translated: string): string | null {
  const verb = first(source);
  if (!ORDERS[verb.toLowerCase()] || source.length <= verb.length + 1) return null;
  const got = first(translated.trim()).toLowerCase();
  return FORMS.has(got) || DONE.has(got) || got === verb.toLowerCase() || got === "não" ? null : source.slice(verb.length + 1);
}
export function withOrder(source: string, rest: string): string {
  const t = rest.trim();
  // Palavra que veio igual do inglês é nome próprio e fica com a maiúscula.
  const name = source.toLowerCase().includes(first(t).toLowerCase());
  return `${ORDERS[first(source).toLowerCase()]} ${name ? t : t.charAt(0).toLowerCase() + t.slice(1)}`;
}

/** A tradução corrigida, ou null quando saiu ruim demais: nesse caso vale mais o texto original. */
export function polish(source: string, translated: string): string | null {
  let t = translated.replace(/\s+/g, " ").trim();
  if (!t) return null;
  for (const [from, to] of BRAZIL) t = t.replace(from, to);
  const said = first(source).toLowerCase();
  const verb = ORDERS[said];
  if (verb) {
    const got = first(t);
    const known = FORMS.get(got.toLowerCase());
    if ((got.toLowerCase() === said && said !== verb.toLowerCase()) || /^acab/i.test(got)) t = verb + t.slice(got.length);
    else if (known) t = capital(known) + t.slice(got.length);
  }
  t = t
    .replace(/\b(?:em|na|sobre|sobre a|com a|com) dificuldade\b/gi, "na dificuldade")
    .replace(/\bsobre a maior dificuldade\b/gi, "na maior dificuldade")
    .replace(/\b(dificuldade|modo) dur[ao]\b/gi, "$1 difícil")
    .replace(/\b(modo) de? pesadelo\b/gi, "$1 pesadelo")
    .replace(/\bsem (?:receber|sofrer|levar|tomar) (?:qualquer |nenhum )?danos?\b/gi, "sem levar dano");
  if (digits(source) !== digits(t)) return null;
  if (words(t.replace(/["'‘’“”][^"'‘’“”]*["'‘’“”]/g, "")).some((w) => LEFT.has(w))) return null;
  if (!/[.!?…]$/.test(source)) t = t.replace(/\.$/, "");
  return capital(t);
}
/** Sobrou inglês no meio: a frase não foi entendida */
const LEFT = new Set(["the", "with", "your", "you", "and", "without", "of", "on", "from", "kill", "beat"]);

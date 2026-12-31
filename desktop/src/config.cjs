const fs = require("node:fs");
const path = require("node:path");

const { platifyServer } = require("../package.json");
/** "interno": o servidor roda dentro do programa, só neste PC. A porta é fixa porque os cookies e o login dependem do endereço. */
const EMBEDDED = platifyServer === "interno";
const PORT = 47615;
/** Onde os celulares pareados entram, só pela rede de casa e só quando a pessoa liga. */
const PHONE_PORT = 47616;

/** Endereços trocados pelos testes automáticos. No Windows e no Mac, onde o programa é usado de verdade, isto nunca vale. */
const TEST =
  process.platform === "win32" || (process.platform === "darwin" && !process.defaultApp)
    ? {}
    : { steamApi: process.env.PLATIFY_TEST_STEAM, community: process.env.PLATIFY_TEST_COMMUNITY, steamDir: process.env.PLATIFY_TEST_STEAMDIR, updateKey: process.env.PLATIFY_TEST_UPDATE_KEY, releases: process.env.PLATIFY_TEST_RELEASES, releasesApi: process.env.PLATIFY_TEST_RELEASES_API, lan: process.env.PLATIFY_TEST_LAN };

const DEFAULTS = {
  /** Endereço do servidor, gravado no pacote na hora de gerar o programa */
  serverUrl: EMBEDDED ? `http://localhost:${PORT}` : platifyServer,
  shortcuts: { toggle: "Shift+F1", pin: "Shift+F2", step: "Shift+F3" },
  /** Canto dos avisos de conquista */
  corner: "top-right",
  /** Canto da conquista fixada, enquanto a pessoa não escolhe um lugar na tela */
  cardCorner: "top-right",
  /** Lugar livre: de 0 a 1 do espaço que sobra na tela, para valer em qualquer monitor. Vazio, vale o canto */
  cardSpot: null,
  cardSize: 1,
  cardOpacity: 0.95,
  toasts: true,
  /** Segundos depois do aviso da Steam */
  toastDelay: 5,
  openAtLogin: false,
  /** Mostrar o jogo e as conquistas no perfil do Discord */
  discord: true,
  /** Já entrou alguma vez neste PC: abre em Entrar, não em Criar conta */
  returning: false,
  /** Já foi avisado de que fechar a janela deixa o programa na bandeja */
  trayHint: false,
  /** Celulares podem entrar pelo Wi-Fi */
  phone: false,
  /** O que prova que um celular já foi pareado */
  phoneSecret: "",
  /** Última versão cujas novidades a pessoa viu. Vazio em quem vem de antes da 1.3 */
  lastVersion: "",
};

/** HTTPS em qualquer lugar; HTTP só no próprio PC ou na rede de casa. */
function cleanUrl(value) {
  let url;
  try {
    url = new URL(String(value).trim());
  } catch {
    return null;
  }
  const local = /^(localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(url.hostname);
  if (url.username || url.password) return null;
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null;
  return url.origin;
}

const KEY = /^((CommandOrControl|Control|Alt|Shift|Super)\+)*([A-Z0-9]|F([1-9]|1\d|2[0-4])|Space|Tab|Insert|Delete|Home|End|PageUp|PageDown|Up|Down|Left|Right|num[0-9]|`|-|=|\[|\]|\\|;|'|,|\.|\/)$/;

/** Uma letra sozinha seria capturada no sistema inteiro, então só teclas F dispensam modificador. */
function validShortcut(value) {
  return typeof value === "string" && KEY.test(value) && (value.includes("+") || /^F\d+$/.test(value));
}

const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];
const clamp = (n, min, max, fallback) => (Number.isFinite(Number(n)) ? Math.min(max, Math.max(min, Number(n))) : fallback);

const spot = (v) => (v && typeof v === "object" && Number.isFinite(v.x) && Number.isFinite(v.y) ? { x: clamp(v.x, 0, 1, 0), y: clamp(v.y, 0, 1, 0) } : null);
const SIZE = { min: 0.6, max: 1.8 };

/** Aceita qualquer coisa vinda do disco ou da tela e devolve sempre uma configuração válida. */
function normalize(input, base = DEFAULTS) {
  const i = input && typeof input === "object" ? input : {};
  const s = i.shortcuts && typeof i.shortcuts === "object" ? i.shortcuts : {};
  const pick = (k) => (validShortcut(s[k]) ? s[k] : base.shortcuts[k]);
  return {
    serverUrl: EMBEDDED ? DEFAULTS.serverUrl : (cleanUrl(i.serverUrl) ?? base.serverUrl),
    shortcuts: { toggle: pick("toggle"), pin: pick("pin"), step: pick("step") },
    corner: CORNERS.includes(i.corner) ? i.corner : base.corner,
    // Até a 1.6 um canto só valia para os dois.
    cardCorner: CORNERS.includes(i.cardCorner) ? i.cardCorner : base === DEFAULTS && CORNERS.includes(i.corner) ? i.corner : base.cardCorner,
    cardSpot: i.cardSpot === undefined ? base.cardSpot : spot(i.cardSpot),
    cardSize: clamp(i.cardSize ?? base.cardSize, SIZE.min, SIZE.max, base.cardSize),
    // Abaixo de 80% o texto some em cenas claras.
    cardOpacity: clamp(i.cardOpacity ?? base.cardOpacity, 0.8, 1, base.cardOpacity),
    toasts: typeof i.toasts === "boolean" ? i.toasts : base.toasts,
    toastDelay: Math.round(clamp(i.toastDelay ?? base.toastDelay, 0, 15, base.toastDelay)),
    discord: typeof i.discord === "boolean" ? i.discord : base.discord,
    returning: typeof i.returning === "boolean" ? i.returning : base.returning,
    trayHint: typeof i.trayHint === "boolean" ? i.trayHint : base.trayHint,
    phone: typeof i.phone === "boolean" ? i.phone : base.phone,
    phoneSecret: typeof i.phoneSecret === "string" && /^[\w-]{32}$/.test(i.phoneSecret) ? i.phoneSecret : base.phoneSecret,
    lastVersion: typeof i.lastVersion === "string" && /^\d+\.\d+\.\d+$/.test(i.lastVersion) ? i.lastVersion : base.lastVersion,
    openAtLogin: typeof i.openAtLogin === "boolean" ? i.openAtLogin : base.openAtLogin,
  };
}

function load(dir) {
  try {
    return normalize(JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")));
  } catch {
    return normalize({});
  }
}

const isNew = (dir) => !fs.existsSync(path.join(dir, "config.json"));

function save(dir, config) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "config.json");
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(config, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}

module.exports = { DEFAULTS, EMBEDDED, PHONE_PORT, PORT, TEST, cleanUrl, validShortcut, normalize, isNew, load, save };

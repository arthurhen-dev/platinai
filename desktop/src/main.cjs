const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, nativeImage, nativeTheme, Notification, powerMonitor, screen, session, shell, Tray } = require("electron");
const store = require("./config.cjs");
const { oldKeys } = require("./keys.cjs");
const { Presence, describe } = require("./discord.cjs");
const { parseLibrary } = require("./library.cjs");
const { PhoneDoor, newSecret } = require("./phone.cjs");
const { LocalServer } = require("./server.cjs");
const { Updater } = require("./updater.cjs");
const { runningAppId, steamInfo } = require("./steam.cjs");
const { Toasts, cleanUnlock } = require("./toasts.cjs");
const { UnlockWatcher } = require("./unlocks.cjs");

const PARTITION = "persist:platify";
const STEAM_HOSTS = /^(steamcommunity\.com|([a-z0-9-]+\.)*steampowered\.com)$/;
const CARD = { width: 420, height: 212, margin: 16 };
const PEEK = 5000;
const { platifyRepo: REPO, discordApp: DISCORD } = require("../package.json");
const RELEASES = `https://github.com/${REPO}/releases`;
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases`;
const icon = path.join(__dirname, "../assets/icon.png");
const MAC = process.platform === "darwin";
/** No Mac, só um painel aparece por cima de um jogo em tela cheia, e sem tirar o foco dele. */
const FLOATING = MAC ? { type: "panel", enableLargerThanScreen: true } : {};

// O app já se chamou Platify. A pasta continua a mesma para a conta, as chaves e as preferências não se perderem.
app.setPath("userData", path.join(app.getPath("appData"), "Platify"));

let config;
let main = null;
let overlay = null;
let toasts = null;
let settingsWindow = null;
let loginWindow = null;
let tray = null;
let quitting = false;
/** A janela de configurações tem mudança por salvar */
let unsaved = false;
let failed = [];
let signedIn = false;
/** Entrada dos celulares pareados pelo Wi-Fi. */
let phone = null;
/** Só existe quando o servidor roda dentro do programa. */
let server = null;
let updater = null;
/** Pediu para atualizar com o download no meio: instala sozinho quando terminar. */
let wantsUpdate = false;
/** Versão já avisada pelo Windows. O aviso fica guardado aqui para o clique nele funcionar. */
let told = { version: null, note: null };
let peek = null;
/** Para onde voltar quando o painel fecha: escondido ou cartão. */
let resting = "hidden";
/** Quem abriu a escolha do lugar da conquista fixada, para voltar para lá. */
let placing = null;
/** mode: hidden (nada na tela), panel (por cima do jogo, com mouse), card (cartão fixado, os cliques passam) ou place (a pessoa escolhe o lugar do cartão) */
const state = { appId: null, since: null, mode: "hidden" };

const snapshot = () => ({ ...state, shortcuts: config.shortcuts, card: { size: config.cardSize, ...(state.mode === "place" && placing.at) } });
const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};
const fromServer = (url) => originOf(url) === config.serverUrl;
const openOutside = (url) => {
  // Em desenvolvimento o próprio servidor pode ser http://localhost.
  if (!/^https:\/\//.test(url) && !fromServer(url)) return false;
  void shell.openExternal(url).catch(() => {});
  return true;
};

const offline = (win) => void win.loadFile(path.join(__dirname, "offline.html"), { query: server ? { interno: "1" } : { servidor: config.serverUrl } });
const waiting = () => server && !server.ready;
/** Uma página que cai deixa a janela preta. Ela volta sozinha; se cair de novo logo em seguida, aparece a tela de erro. */
function revive(win, reload) {
  let falls = [];
  win.webContents.on("render-process-gone", (_e, { reason }) => {
    if (quitting || reason === "clean-exit" || win.isDestroyed()) return;
    console.error("A página caiu", reason);
    falls = [...falls.filter((at) => Date.now() - at < 60_000), Date.now()];
    // Recarregar dentro do próprio evento não funciona.
    setTimeout(() => !quitting && !win.isDestroyed() && (falls.length > 3 ? offline(win) : reload()), 300);
  });
}
const pathOf = (url) => {
  const u = new URL(url);
  return u.pathname + u.search;
};

// ───────────── Janela principal ─────────────

/** O Platin.ai em uma janela comum: jogos, gráficos, guias e conta. */
function showMain(to) {
  if (main) {
    if (to || main.webContents.getURL().startsWith("file:")) loadMain(to);
    if (main.isMinimized()) main.restore();
    main.show();
    main.focus();
    return;
  }
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  main = new BrowserWindow({
    width: Math.min(1280, width),
    height: Math.min(860, height),
    minWidth: 380,
    minHeight: 560,
    show: false,
    title: "Platin.ai",
    icon,
    autoHideMenuBar: true,
    // Sem a faixa do Windows: a página vai até o topo e desenha os próprios botões (src/components/window-bar.tsx).
    titleBarStyle: "hidden",
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#150f24" : "#e4dcf2",
    webPreferences: { preload: path.join(__dirname, "preload-app.cjs"), partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  // Os três botões são os do app, iguais nos dois sistemas.
  if (MAC) main.setWindowButtonVisibility(false);
  main.once("ready-to-show", () => main?.show());
  for (const back of ["show", "focus", "restore"]) main.on(back, () => updater?.poke());
  for (const change of ["show", "hide", "minimize", "restore"]) main.on(change, () => void share());
  main.on("page-title-updated", (e) => e.preventDefault());
  const wc = main.webContents;
  // É assim que o servidor sabe que a página está nesta janela e precisa da barra de cima.
  wc.setUserAgent(`${wc.getUserAgent()} PlatinJanela/1`);
  for (const change of ["maximize", "unmaximize", "enter-full-screen", "leave-full-screen", "enter-html-full-screen", "leave-html-full-screen", "restore"]) {
    main.on(change, () => setImmediate(() => main && !main.isDestroyed() && main.webContents.send("app:window", windowState())));
  }
  wc.on("before-input-event", (event, input) => {
    if (input.key !== "F11" || input.type !== "keyDown" || input.isAutoRepeat) return;
    event.preventDefault();
    toggleFull();
  });
  wc.setWindowOpenHandler(({ url }) => {
    if (fromServer(url)) showMain(pathOf(url));
    else openOutside(url);
    return { action: "deny" };
  });
  const guard = (event, url) => {
    if (!fromServer(url)) {
      event.preventDefault();
      openOutside(url);
    } else if (new URL(url).pathname === "/api/auth/steam") {
      // O login da Steam tem janela própria, com o endereço à vista.
      event.preventDefault();
      openLogin("app", new URL(url).searchParams.get("lista") === "1");
    } else if (new URL(url).pathname === "/") {
      // A página inicial apresenta o app a quem ainda não o tem.
      event.preventDefault();
      loadMain();
    }
  };
  wc.on("will-navigate", guard);
  wc.on("will-redirect", guard);
  wc.on("did-fail-load", (_e, code, _d, url, isMain) => {
    if (isMain && code !== -3 && url !== "about:blank" && main) offline(main);
  });
  revive(main, () => loadMain());
  main.on("close", (event) => {
    if (quitting) return;
    event.preventDefault();
    // No Mac, esconder uma janela em tela cheia deixaria uma tela preta no lugar.
    if (MAC && main.isFullScreen()) {
      main.once("leave-full-screen", () => main?.hide());
      main.setFullScreen(false);
    } else main.hide();
    if (config.trayHint) return;
    config = { ...config, trayHint: true };
    store.save(app.getPath("userData"), config);
    if (Notification.isSupported()) {
      new Notification({ title: "O Platin.ai continua em execução", body: `${config.shortcuts.toggle} abre o overlay durante o jogo. ${MAC ? "Para encerrar, use o ícone na barra de menus." : "Para encerrar, use o ícone próximo ao relógio."}`, icon }).show();
    }
  });
  loadMain(to);
}

const toggleFull = () => main?.setFullScreen(!main.isFullScreen());
const windowState = () => ({ maximized: Boolean(main?.isMaximized()), fullscreen: Boolean(main?.isFullScreen()) });

/** As telas que não vêm do servidor seguem o tema escolhido no app, e não o do Windows. */
async function followTheme() {
  const jar = session.fromPartition(PARTITION).cookies;
  const apply = (value) => (nativeTheme.themeSource = value === "branco" ? "light" : value === "light" || value === "system" ? value : "dark");
  apply((await jar.get({ url: config.serverUrl, name: "platify_tema" }).catch(() => []))[0]?.value);
  jar.on("changed", (_e, cookie, _cause, removed) => cookie.name === "platify_tema" && !removed && apply(cookie.value));
}

/** Com sessão aberta, /entrar leva direto ao painel. */
const loadMain = (to) => {
  if (waiting()) void main?.loadFile(path.join(__dirname, "abrindo.html"));
  else openMain(to);
};
const openMain = (to) => void main?.loadURL(`${config.serverUrl}${to ?? (server ? "/painel" : config.returning ? "/entrar" : "/criar-conta")}`).catch(() => {});

/** As duas janelas dividem a sessão: entrar ou sair em uma atualiza a outra. */
async function followSession() {
  // Com tudo neste PC não há conta para entrar ou sair.
  if (server) return;
  const jar = session.fromPartition(PARTITION).cookies;
  const read = async () => (await jar.get({ url: config.serverUrl }).catch(() => [])).some((c) => /^sb-.+-auth-token/.test(c.name) && c.value);
  signedIn = await read();
  let timer = null;
  jar.on("changed", () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const now = await read();
      if (now === signedIn) return;
      signedIn = now;
      if (now && !config.returning) {
        config = { ...config, returning: true };
        store.save(app.getPath("userData"), config);
      }
      if (state.mode !== "panel") loadOverlay();
      if (main && !main.isFocused()) loadMain();
    }, 500);
  });
}

// ───────────── Janela sobre o jogo ─────────────

function bounds(mode) {
  // Abre no monitor onde o jogador está.
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  return mode === "card" ? cardBounds(display) : display.bounds;
}
function cardBounds(display) {
  const width = Math.round(CARD.width * config.cardSize);
  const height = Math.round(CARD.height * config.cardSize);
  if (config.cardSpot) {
    const { x, y, width: w, height: h } = display.bounds;
    return { x: Math.round(x + (w - width) * config.cardSpot.x), y: Math.round(y + (h - height) * config.cardSpot.y), width, height };
  }
  const a = display.workArea;
  return {
    x: config.cardCorner.endsWith("left") ? a.x + CARD.margin : a.x + a.width - width - CARD.margin,
    y: config.cardCorner.startsWith("top") ? a.y + CARD.margin : a.y + a.height - height - CARD.margin,
    width,
    height,
  };
}

/** Mostra a conquista fixada solta na tela, para a pessoa arrastar e mudar o tamanho. */
function openPlacer(from, size = config.cardSize) {
  if (placing) return;
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { x, y, width, height } = cardBounds(display);
  const free = (at, start, room) => (room > 0 ? Math.min(1, Math.max(0, (at - start) / room)) : 0);
  placing = { from, before: state.mode, at: { size, x: free(x, display.bounds.x, display.bounds.width - width), y: free(y, display.bounds.y, display.bounds.height - height) } };
  if (from === "settings") settingsWindow?.hide();
  setMode("place");
}
function closePlacer(chosen) {
  if (!placing) return;
  const { from, before } = placing;
  if (chosen) {
    const { cardSpot, cardSize } = store.normalize({ cardSpot: chosen, cardSize: chosen.size }, config);
    if (cardSpot) remember({ cardSpot, cardSize });
  }
  placing = null;
  setMode(before);
  if (from === "settings" && settingsWindow) {
    settingsWindow.webContents.send("settings:card", chosen ? { cardSize: config.cardSize, cardSpot: config.cardSpot } : null);
    settingsWindow.show();
  } else if (from === "app") showMain();
}

/**
 * Link de fora clicado no painel: ele fica sempre na frente, então precisa sair para o navegador aparecer.
 * Só some quando o navegador assume o foco (ou logo depois): esconder antes devolveria o foco ao jogo.
 */
function leaveTo(url) {
  if (!openOutside(url) || state.mode !== "panel") return;
  const leave = () => {
    clearTimeout(timer);
    overlay.off("blur", leave);
    if (state.mode === "panel") setMode("hidden");
  };
  const timer = setTimeout(leave, 1500);
  overlay.once("blur", leave);
}

function createOverlay() {
  overlay = new BrowserWindow({
    ...bounds("panel"),
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    title: "Overlay do Platin.ai",
    icon,
    ...FLOATING,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      partition: PARTITION,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      // Escondida, a página ainda registra a sessão e recebe as conquistas.
      backgroundThrottling: false,
    },
  });
  // Acima de janelas comuns e de jogos em janela ou tela cheia sem bordas.
  overlay.setAlwaysOnTop(true, "screen-saver");
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });

  overlay.on("page-title-updated", (e) => e.preventDefault());
  const wc = overlay.webContents;
  wc.setWindowOpenHandler(({ url }) => {
    if (fromServer(url)) {
      setMode("hidden");
      showMain(pathOf(url));
    } else leaveTo(url);
    return { action: "deny" };
  });
  // A ponte com o programa só existe em páginas do servidor configurado.
  const guard = (event, url) => {
    if (!fromServer(url)) {
      event.preventDefault();
      leaveTo(url);
    }
  };
  wc.on("will-navigate", guard);
  wc.on("will-redirect", guard);
  wc.on("did-fail-load", (_e, code, _d, url, isMain) => {
    if (isMain && code !== -3 && url !== "about:blank") offline(overlay);
  });
  revive(overlay, () => loadOverlay());
  overlay.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      setMode("hidden");
    }
  });
  loadOverlay();
}

const loadOverlay = (to) => {
  if (!waiting()) openOverlay(to);
};
const openOverlay = (to) => void overlay.loadURL(`${config.serverUrl}${to ?? `/overlay${state.appId ? `/${state.appId}` : ""}`}`).catch(() => {});
const publish = () => overlay && fromServer(overlay.webContents.getURL()) && overlay.webContents.send("overlay:state", snapshot());

function setMode(mode) {
  clearTimeout(peek);
  // Qualquer outra coisa que mexa no overlay encerra a escolha do lugar, sem salvar.
  if (placing && mode !== "place") {
    if (placing.from === "settings") settingsWindow?.show();
    placing = null;
  }
  if (mode !== "hidden" && overlay.webContents.getURL().startsWith("file:")) loadOverlay();
  const changed = state.mode !== mode;
  state.mode = mode;
  if (mode === "hidden") {
    overlay.hide(); // no Windows, o foco volta para o jogo
    publish();
    return;
  }
  // A página troca de conteúdo antes de a janela mudar de tamanho, para o painel não piscar cortado.
  if (changed) overlay.setOpacity(0);
  publish();
  const card = mode === "card";
  overlay.setBounds(bounds(mode));
  overlay.setIgnoreMouseEvents(card);
  overlay.setFocusable(!card);
  overlay.setSkipTaskbar(true);
  if (card) {
    overlay.showInactive();
    overlay.blur();
  } else {
    overlay.show();
    overlay.focus();
  }
  setTimeout(() => !overlay.isDestroyed() && overlay.setOpacity(card ? config.cardOpacity : 1), changed ? 70 : 0);
}

const closePanel = () => setMode(resting);
const togglePanel = () => (state.mode === "place" ? closePlacer(null) : state.mode === "panel" ? closePanel() : setMode("panel"));
function toggleCard() {
  // Espiando pelo atalho de concluir, fixar mantém o cartão na tela.
  resting = state.mode === "card" && resting === "card" ? "hidden" : "card";
  setMode(resting);
  void share();
}
/** Sem nada na tela, o primeiro toque só mostra o cartão: nenhuma tecla age às cegas. */
function step() {
  if (state.mode === "hidden") {
    setMode("card");
  } else overlay.webContents.send("overlay:step");
  if (state.mode === "card" && resting === "hidden") {
    clearTimeout(peek);
    peek = setTimeout(() => state.mode === "card" && resting === "hidden" && setMode("hidden"), PEEK);
  }
}

// ───────────── Login na Steam ─────────────

/** Janela com moldura e endereço no título, para dar para ver que a senha vai para a Steam. */
function openLogin(from, again = false) {
  if (loginWindow) return loginWindow.focus();
  setMode("hidden");
  loginWindow = new BrowserWindow({
    width: 920,
    height: 760,
    icon,
    title: "Entrar com a Steam",
    autoHideMenuBar: true,
    alwaysOnTop: true,
    webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  const wc = loginWindow.webContents;
  const allowed = (url) => {
    try {
      const u = new URL(url);
      return u.origin === config.serverUrl || (u.protocol === "https:" && STEAM_HOSTS.test(u.hostname));
    } catch {
      return false;
    }
  };
  const block = (event, url) => {
    if (!allowed(url)) {
      event.preventDefault();
      openOutside(url);
    }
  };
  let back = null;
  let done = false;
  const inLogin = (url) => new URL(url).pathname.startsWith("/api/auth/steam");
  /** O login acabou: esta janela nunca abre uma página do app, só diz à principal para onde ir. */
  const finish = (url) => {
    if (done) return;
    done = true;
    const u = new URL(url);
    back = from === "app" || u.pathname.startsWith("/overlay/entrar") ? u.pathname + u.search : null;
    const win = loginWindow;
    if (!server || u.searchParams.has("erro")) return void setImmediate(() => !win.isDestroyed() && win.close());
    // Enquanto a sessão da Steam ainda existe, guarda a lista de jogos que ela mostra à própria pessoa.
    win.hide();
    if (main) void main.loadFile(path.join(__dirname, "abrindo.html"), { query: { jogos: "1" } }).catch(() => {});
    void saveLibrary()
      .then(prepare)
      .finally(() => !win.isDestroyed() && win.close());
  };
  const step = (event, url) => {
    if (fromServer(url) && !inLogin(url)) {
      event.preventDefault();
      finish(url);
    } else block(event, url);
  };
  wc.on("will-navigate", step);
  wc.on("will-redirect", step);
  wc.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  const failed = () => finish(`${config.serverUrl}${from === "app" ? "/conectar" : "/overlay/entrar"}?erro=steam`);
  wc.on("did-fail-load", (_e, code, _d, _url, isMain) => isMain && code !== -3 && failed());
  wc.on("render-process-gone", (_e, { reason }) => reason !== "clean-exit" && failed());
  loginWindow.on("page-title-updated", (event) => event.preventDefault());
  wc.on("did-navigate", (_e, url) => {
    loginWindow?.setTitle(`Entrar com a Steam (${new URL(url).hostname})`);
    if (fromServer(url) && !inLogin(url)) finish(url);
  });
  loginWindow.on("closed", () => {
    loginWindow = null;
    void forgetSteam();
    if (from === "app") {
      loadOverlay();
      // Fechada no meio, a página de onde a pessoa saiu continua lá.
      showMain(back ?? undefined);
    } else {
      loadOverlay(back ?? undefined);
      if (main) loadMain();
      setMode("panel");
    }
  });
  void loginWindow.loadURL(`${config.serverUrl}/api/auth/steam${from !== "app" ? "?destino=overlay" : again ? "?lista=1" : ""}`).catch(() => {});
}

/** Lê uma vez a página "Todos os jogos". Se a Steam mudar a página, os jogos já abertos neste PC ainda aparecem. */
async function saveLibrary() {
  const s = session.fromPartition(PARTITION);
  const read = async (query) => {
    try {
      const res = await s.fetch(`https://steamcommunity.com/my/games/${query}`, { signal: AbortSignal.timeout(10_000), bypassCustomProtocolHandlers: true });
      return (res.ok && parseLibrary(await res.text())) || null;
    } catch (error) {
      console.error("Lista de jogos não lida", error.message);
      return null;
    }
  };
  // Os dois formatos ao mesmo tempo: vale o primeiro que vier, com uma chance curta para o que traz o progresso.
  const tries = [read("?tab=all"), read("?tab=all&xml=1")];
  const need = (t) => t.then((f) => f ?? Promise.reject(new Error("sem lista")));
  let found = await Promise.any(tries.map(need)).catch(() => null);
  if (!found) return;
  if (!found.progress.length) {
    const other = await Promise.race([Promise.all(tries), new Promise((done) => setTimeout(done, 1500, []))]);
    found = other.find((f) => f?.progress.length) ?? found;
  }
  const file = path.join(app.getPath("userData"), "biblioteca.json");
  await fs.promises.writeFile(`${file}.tmp`, JSON.stringify(found));
  await fs.promises.rename(`${file}.tmp`, file);
}

/** Importa os jogos antes de mostrar o Início, para ele já abrir cheio. Se demorar, abre assim mesmo e a página continua. */
async function prepare() {
  const origin = config.serverUrl;
  await session
    .fromPartition(PARTITION)
    .fetch(`${origin}/api/sync/library?agora=1`, { method: "POST", headers: { origin, "sec-fetch-site": "same-origin" }, signal: AbortSignal.timeout(6000) })
    .then((r) => r.ok || console.error("Primeira leitura recusada", r.status))
    .catch((error) => console.error("Primeira leitura ainda em andamento", error.message));
}

/** A sessão da Steam não precisa ficar guardada neste programa depois do login. */
async function forgetSteam() {
  const jar = session.fromPartition(PARTITION).cookies;
  const cookies = await jar.get({}).catch(() => []);
  for (const c of cookies) {
    const host = c.domain.replace(/^\./, "");
    if (STEAM_HOSTS.test(host) || host === "steamcommunity.com") await jar.remove(`https://${host}${c.path}`, c.name).catch(() => {});
  }
}

// ───────────── Configurações ─────────────

function openSettings() {
  if (settingsWindow) {
    settingsWindow.show();
    return settingsWindow.focus();
  }
  const before = state.mode;
  setMode("hidden");
  settingsWindow = new BrowserWindow({
    width: 540,
    height: Math.min(960, screen.getPrimaryDisplay().workAreaSize.height),
    icon,
    title: "Configurações de overlay",
    autoHideMenuBar: true,
    backgroundColor: "#150f24",
    alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, "preload-settings.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  settingsWindow.webContents.on("will-navigate", (e) => e.preventDefault());
  settingsWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  // Fechar com mudança por salvar pergunta antes. Sair do programa ou atualizar não fica preso nisso.
  settingsWindow.on("close", (e) => {
    if (quitting || !unsaved || settingsWindow.webContents.isCrashed()) return;
    e.preventDefault();
    settingsWindow.webContents.send("settings:leave");
  });
  settingsWindow.on("closed", () => {
    settingsWindow = null;
    unsaved = false;
    registerShortcuts();
    // Volta para onde a pessoa estava quando abriu as configurações.
    if (!quitting && before !== "hidden") setMode(before);
  });
  // Solta os atalhos enquanto a tela está aberta, para que possam ser digitados.
  globalShortcut.unregisterAll();
  void settingsWindow.loadFile(path.join(__dirname, "settings.html"));
}

function registerShortcuts() {
  globalShortcut.unregisterAll();
  const actions = { toggle: togglePanel, pin: toggleCard, step };
  failed = Object.entries(actions).flatMap(([name, run]) => {
    try {
      return globalShortcut.register(config.shortcuts[name], run) ? [] : [config.shortcuts[name]];
    } catch {
      return [config.shortcuts[name]];
    }
  });
  updateTray();
  if (failed.length && Notification.isSupported()) {
    new Notification({ title: "Atalho indisponível", body: `${failed.join(", ")} já está em uso por outro programa. Altere em Configurações de overlay.`, icon }).show();
  }
}

function applyConfig(next) {
  const moved = next.serverUrl !== config.serverUrl;
  config = next;
  store.save(app.getPath("userData"), config);
  if (moved) {
    loadOverlay();
    loadMain();
  }
  publish();
}

const isOverlay = (event) =>
  overlay && event.sender === overlay.webContents && event.senderFrame === overlay.webContents.mainFrame && (fromServer(event.senderFrame?.url ?? "") || event.sender.getURL().startsWith("file:"));
const isMain = (event) => main && event.sender === main.webContents && event.senderFrame === main.webContents.mainFrame && (fromServer(event.senderFrame?.url ?? "") || event.sender.getURL().startsWith("file:"));
const isSettings = (event) => settingsWindow && event.sender === settingsWindow.webContents;

ipcMain.handle("overlay:state", (e) => (isOverlay(e) ? snapshot() : null));
ipcMain.on("overlay:pin", (e) => isOverlay(e) && toggleCard());
ipcMain.on("overlay:hide", (e) => isOverlay(e) && closePanel());
ipcMain.on("overlay:settings", (e) => isOverlay(e) && openSettings());
ipcMain.on("overlay:placed", (e, chosen) => isOverlay(e) && closePlacer(chosen && typeof chosen === "object" ? { x: chosen.x, y: chosen.y, size: chosen.size } : null));
ipcMain.on("app:place", (e) => isMain(e) && openPlacer("app"));
ipcMain.on("settings:place", (e, size) => isSettings(e) && openPlacer("settings", store.normalize({ cardSize: size }, config).cardSize));
function retry(load) {
  if (waiting()) {
    server.crashes = 0;
    server.start();
    loadMain();
  } else load();
}
ipcMain.on("overlay:retry", (e) => isOverlay(e) && retry(loadOverlay));
ipcMain.on("overlay:login", (e) => isOverlay(e) && openLogin("overlay"));
ipcMain.on("app:settings", (e) => isMain(e) && openSettings());
ipcMain.handle("app:window", (e) => (isMain(e) ? windowState() : null));
ipcMain.on("app:minimize", (e) => isMain(e) && main.minimize());
ipcMain.on("app:maximize", (e) => isMain(e) && (main.isMaximized() ? main.unmaximize() : main.maximize()));
ipcMain.on("app:close", (e) => isMain(e) && main.close());
ipcMain.on("app:fullscreen", (e) => isMain(e) && toggleFull());
// Só o número do jogo vem da página: o endereço é sempre o da Steam.
ipcMain.handle("app:play", async (e, appId) => {
  if (!isMain(e) || !Number.isSafeInteger(appId) || appId <= 0) return null;
  try {
    await shell.openExternal(`steam://rungameid/${appId}`);
    return {};
  } catch {
    return { error: "Não foi possível abrir a Steam. Verifique se ela está instalada." };
  }
});
ipcMain.on("app:retry", (e) => isMain(e) && retry(loadMain));
// Reserva: o servidor também vê a conquista pela Steam. A que já foi avisada pelo arquivo local não repete.
ipcMain.on("overlay:unlocks", (e, list) => {
  if (!isOverlay(e) || !Array.isArray(list)) return;
  for (const raw of list.slice(0, 20)) {
    const unlock = cleanUnlock(raw);
    if (unlock && unlock.appId === state.appId && unlock.at >= (state.since ?? Infinity) - 60_000) toasts.add(unlock);
  }
});
ipcMain.handle("settings:get", (e) => (isSettings(e) ? { ...config, embedded: store.EMBEDDED } : null));

// ───────────── Celular ─────────────

async function phoneState(error) {
  return { ...(phone ? await phone.state() : { on: false }), ...(error && { error }) };
}
async function openPhone() {
  try {
    await phone.start();
    return null;
  } catch (error) {
    console.error("Celular", error.message);
    return "Não foi possível ativar o acesso pelo celular. Reinicie o Platin.ai e tente novamente.";
  }
}
const remember = (patch) => {
  config = { ...config, ...patch };
  store.save(app.getPath("userData"), config);
};
ipcMain.handle("app:phone", (e) => (isMain(e) && phone ? phoneState() : null));
ipcMain.handle("app:phone-set", async (e, action) => {
  if (!isMain(e) || !phone) return null;
  if (action === "on") {
    const error = await openPhone();
    if (!error) remember({ phone: true });
    return phoneState(error);
  }
  if (action === "off") {
    phone.stop();
    remember({ phone: false });
  }
  if (action === "renew") remember({ phoneSecret: phone.renew() });
  return phoneState();
});

// ───────────── Atualização ─────────────

/** `percent` vai até o download terminar. Depois é null: pronta para instalar. */
const publicUpdate = () => {
  const { ready, coming } = updater ?? {};
  if (ready) return { version: ready.version, notes: ready.notes, percent: null, asked: wantsUpdate, failed: false };
  return coming ? { ...coming, asked: wantsUpdate } : null;
};
const watching = () => Boolean(main && !main.isDestroyed() && main.isVisible() && !main.isMinimized());

/** O aviso aparece no topo da janela, no app e também nas telas de abertura e de erro, para ninguém ficar preso numa versão com defeito. */
function announceUpdate() {
  updateTray();
  if (main && !main.isDestroyed()) main.webContents.send("app:update", publicUpdate());
  if (!updater.ready) return;
  if (wantsUpdate) void install().then(({ error }) => error && announceUpdate());
  else tellUpdate();
}

/** Com o programa só na bandeja, ninguém vê a faixa: quem avisa é o Windows, uma vez por versão. No meio de um jogo, espera ele fechar. */
function tellUpdate() {
  const version = updater?.ready?.version;
  if (!version || told.version === version || watching() || state.appId || !Notification.isSupported()) return;
  const note = new Notification({ title: `A versão ${version} do Platin.ai está disponível`, body: "Clique para atualizar.", icon });
  note.on("click", () => showMain());
  told = { version, note };
  note.show();
}

async function install() {
  if (updater?.coming && !updater.ready) {
    wantsUpdate = true;
    void updater.check(true);
    announceUpdate();
    return { waiting: true };
  }
  wantsUpdate = false;
  const error = updater ? await updater.launch() : "Nenhuma atualização disponível.";
  if (error) return { error };
  setTimeout(() => app.quit(), 300);
  return {};
}

ipcMain.handle("app:update", (e) => (isMain(e) ? publicUpdate() : null));
ipcMain.handle("app:install", (e) => (isMain(e) ? install() : null));
/** Depois de atualizar, a página mostra o que mudou desde a última versão que a pessoa usou. */
ipcMain.handle("app:news", (e) => (isMain(e) && config.lastVersion !== app.getVersion() ? { from: config.lastVersion || null, to: app.getVersion() } : null));
ipcMain.on("app:news-seen", (e) => isMain(e) && remember({ lastVersion: app.getVersion() }));
/** `reached` separa "não há versão nova" de "não deu para conferir". */
ipcMain.handle("app:check", async (e) => {
  if (!isMain(e) || !updater) return null;
  await updater.check(true);
  return { update: publicUpdate(), reached: updater.reached };
});

ipcMain.handle("app:program", (e) => (isMain(e) ? { version: app.getVersion(), openAtLogin: config.openAtLogin, toasts: config.toasts, shortcuts: config.shortcuts, ...(presence && { discord: config.discord }) } : null));
ipcMain.handle("app:discord", (e, on) => {
  if (!isMain(e)) return null;
  remember({ discord: on === true });
  void share();
  return config.discord;
});
/** A mesma chave da janela de overlay, também em Ajustes: desligada sem querer, ninguém achava. */
ipcMain.handle("app:toasts", (e, on) => {
  if (!isMain(e)) return null;
  remember({ toasts: on === true });
  settingsWindow?.webContents.send("settings:toasts", config.toasts);
  return config.toasts;
});
ipcMain.handle("app:open-at-login", (e, on) => {
  if (!isMain(e)) return null;
  remember({ openAtLogin: on === true });
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: config.openAtLogin });
  return config.openAtLogin;
});

ipcMain.on("settings:unsaved", (e, value) => isSettings(e) && (unsaved = value === true));
ipcMain.on("settings:close", (e) => {
  if (!isSettings(e)) return;
  unsaved = false;
  settingsWindow.close();
});
ipcMain.on("settings:test", (e, corner) => {
  if (!isSettings(e)) return;
  const { corner: safe } = store.normalize({ corner }, config);
  toasts.push({ kicker: "Teste de notificação", name: "Nome da conquista", detail: "Exemplo de notificação durante o jogo.", iconUrl: null, corner: safe });
});
ipcMain.handle("settings:save", (e, value) => {
  if (!isSettings(e)) return null;
  if (!store.cleanUrl(value?.serverUrl)) return { error: "Endereço inválido. Use https:// ou, na rede local, http://.", field: "serverUrl" };
  const keys = Object.entries(value?.shortcuts ?? {});
  const bad = keys.find(([, k]) => !store.validShortcut(k));
  if (bad) return { error: "Atalho inválido. Use uma tecla F ou uma combinação com Ctrl, Alt ou Shift.", field: bad[0] };
  if (new Set(keys.map(([, k]) => k)).size !== keys.length) return { error: "Defina um atalho diferente para cada ação.", field: "toggle" };
  const taken = keys.find(([, k]) => {
    const free = globalShortcut.register(k, () => {});
    globalShortcut.unregister(k);
    return !free;
  });
  if (taken) return { error: `${taken[1]} já está em uso por outro programa. Escolha outro atalho.`, field: taken[0] };
  applyConfig(store.normalize(value, config));
  return { ok: true };
});

// ───────────── Discord ─────────────

/** Só existe quando o pacote traz o número do app no Discord. */
const presence = DISCORD ? new Presence({ clientId: DISCORD }) : null;
const openedAt = Date.now();
let shares = 0;
/** Leva ao perfil do Discord o que está acontecendo agora: o jogo aberto ou, sem ele, o app na tela. Só na bandeja, não mostra nada. */
async function share() {
  if (!presence) return;
  const turn = ++shares;
  const { appId, since } = state;
  if (!config.discord || (server && !server.ready) || (!appId && !watching())) return presence.set(null);
  const info = await session
    .fromPartition(PARTITION)
    .fetch(`${config.serverUrl}/api/presenca${appId ? `?jogo=${appId}` : ""}`, { signal: AbortSignal.timeout(5000) })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  // Enquanto isso, a pessoa pode ter aberto outro jogo ou desligado a chave.
  if (turn !== shares) return;
  if (info) presence.set(describe({ info, playing: Boolean(appId), pinned: resting === "card", since: since ?? openedAt }));
  else if (!appId) presence.set(null);
}

// ───────────── Steam ─────────────

/** O arquivo da Steam pode ter a conquista só em inglês. Se a tradução demorar, o aviso sai com o texto original. */
async function inPortuguese(unlock) {
  const query = new URLSearchParams({ jogo: unlock.appId, conquista: unlock.apiName });
  const found = await session
    .fromPartition(PARTITION)
    .fetch(`${config.serverUrl}/api/traducao?${query}`, { signal: AbortSignal.timeout(2500) })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return found?.name ? (cleanUnlock({ ...unlock, name: found.name, detail: found.description ?? unlock.detail }) ?? unlock) : unlock;
}

const watcher = new UnlockWatcher({
  onUnlock(u) {
    const unlock = cleanUnlock({ ...u, detail: u.description });
    if (!unlock) return;
    void inPortuguese(unlock).then((known) => toasts.add(known));
    // A página pede ao servidor para conferir na Steam, o que atualiza o progresso e avisa o celular.
    if (fromServer(overlay.webContents.getURL())) overlay.webContents.send("overlay:unlock", { appId: unlock.appId, apiName: unlock.apiName });
    // O servidor leva um instante para guardar a conquista nova.
    setTimeout(share, 2500);
  },
});

async function watchSteam() {
  const appId = await runningAppId();
  if (appId !== state.appId) {
    state.appId = appId;
    state.since = appId ? Date.now() : null;
    publish();
    void share();
    if (appId) void steamInfo().then((info) => state.appId === appId && watcher.start({ ...info, appId }));
    else {
      watcher.stop();
      tellUpdate();
    }
  }
  setTimeout(watchSteam, 3000);
}

// ───────────── Mac ─────────────

/** A barra de menus do Mac. Sem ela, copiar, colar e encerrar pelo teclado não funcionam. */
const macMenu = () =>
  Menu.buildFromTemplate([
    {
      label: "Platin.ai",
      submenu: [
        { label: "Configurações de overlay", click: () => overlay && openSettings() },
        { type: "separator" },
        { role: "hide", label: "Ocultar o Platin.ai" },
        { role: "hideOthers", label: "Ocultar outros" },
        { role: "unhide", label: "Mostrar tudo" },
        { type: "separator" },
        { role: "quit", label: "Encerrar o Platin.ai" },
      ],
    },
    {
      label: "Editar",
      submenu: [
        { role: "undo", label: "Desfazer" },
        { role: "redo", label: "Refazer" },
        { type: "separator" },
        { role: "cut", label: "Recortar" },
        { role: "copy", label: "Copiar" },
        { role: "paste", label: "Colar" },
        { role: "selectAll", label: "Selecionar tudo" },
      ],
    },
    {
      label: "Janela",
      submenu: [
        { label: "Tela cheia", accelerator: "Control+Command+F", click: toggleFull },
        { role: "minimize", label: "Minimizar" },
        { role: "close", label: "Fechar" },
      ],
    },
  ]);

/** Fora da pasta Aplicativos, o Mac pode abrir o app de um lugar temporário, e a atualização não teria o que trocar. Devolve true se ele vai reabrir de lá. */
async function settleMac() {
  if (!app.isPackaged || app.isInApplicationsFolder()) return false;
  const { response } = await dialog.showMessageBox({
    type: "question",
    message: "Mover o Platin.ai para a pasta Aplicativos?",
    detail: "Necessário para receber as atualizações.",
    buttons: ["Mover", "Agora não"],
    defaultId: 0,
    cancelId: 1,
  });
  if (response !== 0) return false;
  try {
    return app.moveToApplicationsFolder({ conflictHandler: () => true });
  } catch (error) {
    console.error("Não foi possível mover", error.message);
    return false;
  }
}

// ───────────── Bandeja e início ─────────────

function updateTray() {
  if (!tray) return;
  tray.setToolTip(`Platin.ai (${config.shortcuts.toggle})`);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Abrir o Platin.ai", click: () => showMain() },
      { ...(MAC ? { label: "Abrir overlay", accelerator: config.shortcuts.toggle, registerAccelerator: false } : { label: `Abrir overlay\t${config.shortcuts.toggle}` }), click: () => setMode("panel") },
      { label: "Configurações de overlay", click: openSettings },
      ...(updater?.ready ? [{ label: `Atualizar para a versão ${updater.ready.version}`, click: () => void install() }] : []),
      { type: "separator" },
      { label: "Sair do Platin.ai", click: () => app.quit() },
    ]),
  );
}

// Os efeitos desligados no Windows não param as animações daqui: para isso existe a chave em Ajustes.
app.commandLine.appendSwitch("force-prefers-no-reduced-motion");
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => overlay && showMain());
  // Clique no ícone do Dock.
  app.on("activate", () => overlay && showMain());
  app.on("before-quit", () => {
    quitting = true;
    watcher.stop();
    watcher.stopAll();
    server?.stop();
    phone?.stop();
    updater?.stop();
    presence?.stop();
    toasts?.close();
  });
  app.on("window-all-closed", () => {}); // continua na bandeja
  app.on("will-quit", () => globalShortcut.unregisterAll());
  // Nenhuma janela pode carregar conteúdo embutido de fora.
  app.on("web-contents-created", (_e, contents) => contents.on("will-attach-webview", (event) => event.preventDefault()));
  app.whenReady().then(async () => {
    app.setAppUserModelId("app.platify.overlay");
    Menu.setApplicationMenu(MAC ? macMenu() : null);
    if (MAC && (await settleMac())) return;
    config = store.load(app.getPath("userData"));
    // Primeira vez neste PC: não há versão antiga com que comparar, então não há novidade para mostrar.
    if (store.isNew(app.getPath("userData"))) config = { ...config, lastVersion: app.getVersion() };
    for (const s of [session.fromPartition(PARTITION), session.defaultSession]) {
      // Só a tela cheia, pedida por um botão do app.
      s.setPermissionRequestHandler((wc, permission, done) => done(permission === "fullscreen" && wc === main?.webContents));
      s.setPermissionCheckHandler((_wc, permission) => permission === "fullscreen");
    }
    await followTheme();
    updater = new Updater({
      store: path.join(app.getPath("userData"), "atualizacao"),
      current: app.getVersion(),
      publicKey: store.TEST.updateKey,
      releases: store.TEST.releases ?? RELEASES,
      api: store.TEST.releasesApi ?? RELEASES_API,
      onChange: announceUpdate,
      visible: watching,
    });
    if (app.isPackaged) {
      setTimeout(() => updater.start(), 4000);
      // A internet leva alguns segundos para voltar depois que o PC acorda.
      powerMonitor.on("resume", () => setTimeout(() => updater.poke(), 5000));
    }
    if (store.EMBEDDED) {
      const secret = crypto.randomBytes(32).toString("hex");
      const { steamDir } = store.TEST.steamDir ? { steamDir: store.TEST.steamDir } : await steamInfo();
      server = new LocalServer({
        secret,
        steamDir,
        old: oldKeys(),
        onReady: () => {
          if (!overlay) return;
          openOverlay();
          openMain();
        },
        onFail: () => {
          if (main) offline(main);
        },
      });
      // A 0.9.0 e a 0.9.1 instalavam aqui o modo offline do celular, que derrubava as janelas do programa.
      await session.fromPartition(PARTITION).clearStorageData({ storages: ["serviceworkers", "cachestorage"] }).catch(() => {});
      // Só as janelas do programa recebem o segredo que abre os dados.
      await session.fromPartition(PARTITION).cookies.set({ url: config.serverUrl, name: "platin_local", value: secret, httpOnly: true, sameSite: "lax" });
      server.start();
      if (!config.phoneSecret) remember({ phoneSecret: newSecret() });
      phone = new PhoneDoor({ port: store.PHONE_PORT, target: store.PORT, local: () => secret, secret: config.phoneSecret, ...(store.TEST.lan && { address: async () => store.TEST.lan }) });
      if (config.phone) void openPhone();
    }
    begin();
  });

  /** Tudo que vem depois de ter um servidor para abrir. */
  function begin() {
    void followSession();
    toasts = new Toasts({
      icon,
      config: () => config,
      // A mesma escolha de Configurações vale para o aviso.
      still: async () => (await session.fromPartition(PARTITION).cookies.get({ url: config.serverUrl, name: "platify_animacoes" }))[0]?.value === "nao",
    });
    createOverlay();
    try {
      // Na barra de menus do Mac, o ícone tem uma cor só e segue o tema dela. O clique abre o menu.
      tray = new Tray(MAC ? path.join(__dirname, "../assets/barraTemplate.png") : nativeImage.createFromPath(icon).resize({ width: 32, height: 32 }));
      if (!MAC) tray.on("click", () => showMain());
    } catch (error) {
      console.error("Bandeja indisponível", error);
    }
    registerShortcuts();
    void watchSteam();
    // Conquista escolhida, passo novo ou progresso conferido: o perfil acompanha.
    if (presence) setInterval(share, 15_000);
    void steamInfo().then((info) => watcher.startAll(info));
    // Aberto pelo usuário: mostra a janela. Aberto junto com o Windows: fica quieto na bandeja.
    if (!app.getLoginItemSettings().wasOpenedAtLogin) showMain();
  }
}

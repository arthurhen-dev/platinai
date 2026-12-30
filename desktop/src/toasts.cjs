const path = require("node:path");
const { BrowserWindow, screen } = require("electron");

const WIDTH = 404;
const HEIGHT = 116;
const MARGIN = 12;
const LIFE = 6000;
const BUSY_LIFE = 3500;
/** Tempo da saída, em toast.css, com uma folga */
const LEAVE = 340;
const ICON_HOSTS = /(^|\.)(steamstatic\.com|steamcdn-a\.akamaihd\.net|media\.steampowered\.com)$/;

const text = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const icon = (v) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && ICON_HOSTS.test(u.hostname) ? u.href : null;
  } catch {
    return null;
  }
};

/** Aceita só o formato esperado: parte destes dados vem da página do servidor. */
function cleanUnlock(u) {
  if (!u || typeof u !== "object" || !Number.isInteger(u.appId) || !text(u.apiName, 200) || !text(u.name, 200)) return null;
  const at = Number(u.at);
  return { appId: u.appId, apiName: text(u.apiName, 200), name: text(u.name, 200), detail: text(u.detail, 200), iconUrl: icon(u.iconUrl), at: Number.isFinite(at) ? at : Date.now() };
}

/** Janela pequena, transparente e que não recebe cliques nem foco: o jogo não percebe o aviso. */
class Toasts {
  constructor({ icon: windowIcon, config, still = async () => false }) {
    this.config = config;
    this.still = still;
    this.queue = [];
    this.seen = new Set();
    this.timers = new Set();
    this.showing = false;
    this.window = new BrowserWindow({
      width: WIDTH,
      height: HEIGHT,
      show: false,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      title: "Notificações do Platin.ai",
      icon: windowIcon,
      // Por cima de um jogo em tela cheia no Mac.
      ...(process.platform === "darwin" && { type: "panel" }),
      webPreferences: { preload: path.join(__dirname, "preload-toast.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false },
    });
    this.window.setAlwaysOnTop(true, "screen-saver");
    this.window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    this.window.setIgnoreMouseEvents(true);
    this.window.on("page-title-updated", (e) => e.preventDefault());
    this.window.webContents.on("will-navigate", (e) => e.preventDefault());
    this.window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    void this.window.loadFile(path.join(__dirname, "toast.html"));
  }

  /** Agenda o aviso para N segundos depois do aviso da Steam. A mesma conquista só aparece uma vez. */
  add(unlock) {
    const key = `${unlock.appId}/${unlock.apiName}`;
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    const { toasts, toastDelay } = this.config();
    if (!toasts) return true;
    const limit = toastDelay * 1000;
    const wait = Math.min(limit, Math.max(0, unlock.at + limit - Date.now()));
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      this.push({ kicker: "Conquista desbloqueada", name: unlock.name, detail: unlock.detail, iconUrl: unlock.iconUrl });
    }, wait);
    this.timers.add(timer);
    return true;
  }

  push(toast) {
    this.queue.push(toast);
    if (!this.showing) this.next();
  }

  next() {
    const toast = this.queue.shift();
    if (!toast || this.window.isDestroyed()) {
      this.showing = false;
      if (!this.window.isDestroyed()) this.window.hide();
      return;
    }
    this.showing = true;
    const corner = toast.corner ?? this.config().corner;
    const { workArea: a } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    this.window.setBounds({
      x: corner.endsWith("left") ? a.x + MARGIN : a.x + a.width - WIDTH - MARGIN,
      y: corner.startsWith("top") ? a.y + MARGIN : a.y + a.height - HEIGHT - MARGIN,
      width: WIDTH,
      height: HEIGHT,
    });
    this.window.showInactive();
    this.window.moveTop();
    const life = this.queue.length ? BUSY_LIFE : LIFE;
    void this.still()
      .catch(() => false)
      .then((still) => !this.window.isDestroyed() && this.window.webContents.send("toast:show", { ...toast, corner, life, still }));
    setTimeout(() => {
      if (!this.window.isDestroyed()) this.window.webContents.send("toast:hide");
      setTimeout(() => this.next(), LEAVE);
    }, life);
  }

  close() {
    for (const t of this.timers) clearTimeout(t);
    if (!this.window.isDestroyed()) this.window.destroy();
  }
}

module.exports = { Toasts, cleanUnlock };

const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

/** Tipos de mensagem do canal local do Discord. */
const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, PING: 3, PONG: 4 };
/** O Discord aceita poucas trocas seguidas: a mais nova espera a vez dela. */
const GAP = 5000;
const RETRY = 20_000;
/** Nenhuma resposta do Discord chega perto disto. */
const MAX = 1024 * 1024;

/** O Discord abre um canal numerado neste computador. Nada passa pela internet até ele. */
function places(platform = process.platform, env = process.env) {
  const all = [];
  const dirs = platform === "win32" ? ["\\\\?\\pipe"] : [...new Set([env.XDG_RUNTIME_DIR, env.TMPDIR, os.tmpdir(), "/tmp"].filter(Boolean))];
  for (const dir of dirs) for (let i = 0; i < 10; i++) all.push(platform === "win32" ? `${dir}\\discord-ipc-${i}` : path.join(dir, `discord-ipc-${i}`));
  return all;
}

function pack(op, data) {
  const body = Buffer.from(JSON.stringify(data));
  const head = Buffer.alloc(8);
  head.writeInt32LE(op, 0);
  head.writeInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

/** Mantém o perfil do Discord igual ao último estado pedido. Sem o Discord aberto, tenta de novo de tempos em tempos. */
class Presence {
  constructor({ clientId, paths = places(), gap = GAP, retry = RETRY }) {
    Object.assign(this, { clientId, paths, gap, retry });
    this.wanted = null;
    this.shown = "null";
    this.socket = null;
    this.ready = false;
    this.busy = false;
    this.sentAt = 0;
    this.nonce = 0;
    this.stopped = false;
  }

  /** `activity` nulo tira o Platin.ai do perfil. */
  set(activity) {
    if (this.stopped || !this.clientId) return;
    this.wanted = activity;
    if (this.ready) this.flush();
    else if (activity && !this.busy && !this.timer) void this.connect();
  }

  async connect() {
    this.busy = true;
    clearTimeout(this.timer);
    this.timer = null;
    for (const place of this.paths) {
      const socket = await new Promise((done) => {
        const s = net.connect(place);
        s.once("connect", () => done(s));
        s.once("error", () => done(null));
      });
      if (!socket) continue;
      if (this.stopped) return void socket.destroy();
      this.listen(socket);
      socket.write(pack(OP.HANDSHAKE, { v: 1, client_id: this.clientId }));
      this.busy = false;
      return;
    }
    this.busy = false;
    this.again();
  }

  again() {
    if (this.stopped || this.timer || !this.wanted) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.wanted) void this.connect();
    }, this.retry);
    this.timer.unref?.();
  }

  listen(socket) {
    this.socket = socket;
    let rest = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      rest = Buffer.concat([rest, chunk]);
      while (rest.length >= 8) {
        const size = rest.readInt32LE(4);
        if (size < 0 || size > MAX) return void socket.destroy();
        if (rest.length < 8 + size) return;
        const op = rest.readInt32LE(0);
        const body = rest.subarray(8, 8 + size).toString("utf8");
        rest = rest.subarray(8 + size);
        this.receive(op, body);
      }
    });
    socket.on("error", () => {});
    socket.on("close", () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.ready = false;
      // Um Discord que abriu de novo não sabe o que havia no perfil.
      this.shown = "null";
      clearTimeout(this.later);
      this.later = null;
      this.again();
    });
  }

  receive(op, body) {
    let data = null;
    try {
      data = JSON.parse(body);
    } catch {
      return;
    }
    if (op === OP.PING) this.socket?.write(pack(OP.PONG, data));
    else if (op === OP.CLOSE) {
      console.error("Discord", data?.message);
      this.socket?.destroy();
    } else if (data?.evt === "READY") {
      this.ready = true;
      this.flush();
    } else if (data?.evt === "ERROR") console.error("Discord", data.data?.message);
  }

  flush() {
    const next = JSON.stringify(this.wanted);
    if (!this.ready || this.later || next === this.shown) return;
    const wait = this.sentAt + this.gap - Date.now();
    if (wait > 0) {
      this.later = setTimeout(() => {
        this.later = null;
        this.flush();
      }, wait);
      this.later.unref?.();
      return;
    }
    this.sentAt = Date.now();
    this.shown = next;
    this.socket.write(pack(OP.FRAME, { cmd: "SET_ACTIVITY", args: { pid: process.pid, ...(this.wanted && { activity: this.wanted }) }, nonce: String(++this.nonce) }));
  }

  /** Com o canal fechado, o próprio Discord limpa o perfil. */
  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    clearTimeout(this.later);
    this.socket?.destroy();
  }
}

const LOGO = "https://raw.githubusercontent.com/arthurhen-dev/platinai/main/public/icons/512.png";
/** O Discord recusa textos com menos de 2 ou mais de 128 letras. */
const text = (value) => {
  const clean = String(value).trim();
  return clean.length > 128 ? `${clean.slice(0, 127)}…` : clean.length < 2 ? `${clean}\u200b\u200b` : clean;
};
const image = (url) => (typeof url === "string" && /^https:\/\//.test(url) && url.length <= 256 ? url : null);

/**
 * O que aparece no perfil. `info` vem de /api/presenca.
 * A próxima conquista só entra quando a pessoa a escolheu ou deixou a conquista fixada na tela.
 */
function describe({ info, playing, pinned, since }) {
  const timestamps = { start: since };
  if (!playing) {
    const n = info?.platinums ?? 0;
    return { details: "Navegando no app", ...(n > 0 && { state: n === 1 ? "1 jogo platinado" : `${n} jogos platinados` }), timestamps, assets: { large_image: LOGO, large_text: "Platin.ai" } };
  }
  const game = info?.game;
  if (!game) return null;
  const done = game.total > 0 && game.unlocked >= game.total;
  const count = game.total > 0 ? `${game.unlocked} de ${game.total} conquistas` : null;
  const next = !done && (info.chosen || pinned) ? info.next : null;
  const cover = image(game.image);
  return {
    details: text(next && count ? `${game.name} (${count})` : game.name),
    ...((next || count) && { state: text(next ? `Próxima: ${next.name}` : done ? `Platinado: ${count}` : count) }),
    timestamps,
    assets: {
      large_image: cover ?? LOGO,
      large_text: text(game.name),
      ...(next && image(next.image) ? { small_image: next.image, small_text: text(next.name) } : cover && { small_image: LOGO, small_text: "Platin.ai" }),
    },
  };
}

module.exports = { OP, Presence, describe, pack, places };

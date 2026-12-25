const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");

/** Só vale o que foi assinado com a chave particular correspondente, que nunca vai no programa. */
const PUBLIC_KEY = "MCowBQYDK2VwAyEAuyz/ZZZ5gyJbvwkZdUTN4STFYNotoiK9wauX4M9C5xM=";
/** De quanto em quanto tempo pergunta ao GitHub qual é a última versão: com a janela à vista e com o programa só na bandeja. */
const OPEN = 30_000;
const TRAY = 2 * 60_000;
/** A janela voltou para a frente: pergunta na hora, a não ser que tenha acabado de perguntar. */
const JUST = 8_000;
/** A lista completa de versões tem limite de consultas por hora. Só entra quando o caminho curto não resolve. */
const LIST = 5 * 60_000;
const LIST_AGAIN = 2 * 60_000;
/** O GitHub pediu calma. */
const REST = 10 * 60_000;
/** Espera depois de cada download que falhou, para não baixar o programa inteiro sem parar. */
const RETRY = [30_000, 2 * 60_000, 10 * 60_000, 30 * 60_000];
/** Internet parada por este tempo no meio do download: desiste e continua depois, de onde parou. */
const STALL = 60_000;
/** Nome que o publicar.yml dá ao instalador em toda release. */
const ASSET = "Instalar.Platify.exe";
/** O instalador publicado leva o próprio aviso assinado no fim do arquivo: aviso, marca e tamanho do aviso. */
const MARK = Buffer.from("PLATINAI-AVISO-1");
const TAIL = 64 * 1024;
const FILE = /^Instalar Platify \d+\.\d+\.\d+\.exe$/;

/** "0.10.0" vem depois de "0.9.3". */
function newer(a, b) {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/** Lê o aviso de versão e confere a assinatura. Devolve null para qualquer coisa fora do esperado. */
function readManifest(text, publicKey = PUBLIC_KEY) {
  try {
    const { dados, assinatura } = JSON.parse(text);
    const key = crypto.createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" });
    if (!crypto.verify(null, Buffer.from(dados), key, Buffer.from(assinatura, "base64"))) return null;
    const m = JSON.parse(dados);
    if (!/^\d+\.\d+\.\d+$/.test(m.version) || m.file !== `Instalar Platify ${m.version}.exe` || !FILE.test(m.file) || !/^[0-9a-f]{64}$/.test(m.sha256)) return null;
    const size = Number.isSafeInteger(m.size) && m.size > 0 ? m.size : null;
    return { version: m.version, file: m.file, sha256: m.sha256, size, notes: Array.isArray(m.notes) ? m.notes.filter((n) => typeof n === "string").slice(0, 8) : [] };
  } catch {
    return null;
  }
}

/** Junta o aviso assinado ao fim do instalador. O Windows ignora o que vem depois do programa. */
const seal = (exe, manifest) => {
  const text = Buffer.from(manifest);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(text.length);
  return Buffer.concat([exe, text, MARK, length]);
};
/** Acha o aviso no fim de um instalador. */
function readSeal(tail, publicKey) {
  const mark = tail.length - 4 - MARK.length;
  if (mark < 0 || !tail.subarray(mark, mark + MARK.length).equals(MARK)) return null;
  const length = tail.readUInt32LE(tail.length - 4);
  return length <= mark ? readManifest(tail.subarray(mark - length, mark).toString("utf8"), publicKey) : null;
}

async function digest(file) {
  const hash = crypto.createHash("sha256");
  await pipeline(fs.createReadStream(file), hash).catch(() => {});
  return hash.digest("hex");
}

/** Vigia a página de versões do GitHub: todo mundo, o dono do app incluído, só recebe o que foi publicado lá. A versão nova é copiada para uma pasta do programa e só essa cópia, já conferida, é executada. */
class Updater {
  /**
   * `releases`: página de versões do GitHub, de onde vem a atualização de quem baixou por lá. `api`: a mesma lista, para programas.
   * `onChange` é chamado quando aparece versão nova, a cada 1% baixado, quando ela fica pronta e se o download falha.
   */
  constructor({ releases, api, store, current, publicKey, onChange = () => {}, visible = () => true }) {
    Object.assign(this, { releases, api, store, current, publicKey, onChange, visible });
    /** Última pergunta curta e última lista completa */
    this.looked = 0;
    this.asked = 0;
    this.restUntil = 0;
    /** Release que já foi conferida: enquanto a última for ela, não há o que fazer. */
    this.tag = null;
    /** Instaladores do GitHub cujo aviso já foi lido: só os novos são consultados de novo. */
    this.seen = new Map();
    this.ready = null;
    /** Versão nova que está sendo baixada: { version, notes, percent, failed } */
    this.coming = null;
    this.checking = null;
    this.downloading = null;
    this.fails = 0;
    this.retryAt = 0;
    /** A última conferência chegou a falar com o GitHub */
    this.reached = false;
  }

  start() {
    const next = () => {
      this.timer = setTimeout(() => void this.check().finally(next), this.visible() ? OPEN : TRAY);
      this.timer.unref?.();
    };
    this.started = true;
    void this.check().finally(next);
  }

  stop() {
    this.started = false;
    clearTimeout(this.timer);
    this.abort?.abort();
  }

  /** A pessoa voltou ao app, ou o PC acordou: não espera a próxima hora marcada. */
  poke() {
    if (this.started && Date.now() - this.looked > JUST) void this.check();
  }

  /** Termina quando já sabe se há versão nova. O download continua por trás. */
  check(now = false) {
    this.checking ??= this.look(now)
      .catch((error) => console.error("Atualização não verificada", error.message))
      .finally(() => (this.checking = null));
    return this.checking;
  }

  /** Para os testes: a conferência e o download terminaram. */
  async settled() {
    await this.checking;
    await this.downloading;
  }

  async look(now) {
    this.reached = false;
    if (!this.releases || (!now && Date.now() < this.restUntil)) return;
    this.looked = Date.now();
    if (now) this.retryAt = 0;
    const tag = await this.latest().catch(() => null);
    const fresh = tag !== null && tag !== this.tag;
    let found = null;
    if (fresh) {
      const url = `${this.releases}/download/${encodeURIComponent(tag)}/${ASSET}`;
      const notice = await this.notice(url).catch(() => null);
      if (notice) {
        this.tag = tag;
        if (this.wanted(notice)) found = { found: notice, url };
      }
    }
    const unsolved = tag === null || this.tag !== tag;
    if (unsolved && (now || Date.now() - this.asked > (tag === null ? LIST : LIST_AGAIN))) {
      this.asked = Date.now();
      found = await this.fromList(tag);
    }
    if (found) this.pending = found;
    if (this.pending) return this.bring(this.pending);
    // Depois de atualizar, o instalador guardado não serve mais. Se ainda estiver em uso, fica para a próxima.
    if (!this.ready) await fs.promises.rm(this.store, { recursive: true, force: true }).catch(() => {});
  }

  wanted(notice) {
    return Boolean(notice.size) && newer(notice.version, this.ready?.version ?? this.current);
  }

  get(url, options = {}) {
    return fetch(url, { signal: AbortSignal.timeout(20_000), ...options, headers: { "user-agent": "Platin.ai", ...options.headers } });
  }

  /** Qual é a última release. É só o endereço para onde o GitHub manda: uma resposta vazia, sem limite por hora. */
  async latest() {
    const res = await this.get(`${this.releases}/latest`, { method: "HEAD", redirect: "manual" });
    if (res.status === 429 || res.status === 403) {
      this.restUntil = Date.now() + REST;
      return null;
    }
    const to = res.headers.get("location") ?? "";
    if (!to.startsWith(`${this.releases}/tag/`)) return null;
    this.reached = true;
    return decodeURIComponent(to.slice(`${this.releases}/tag/`.length));
  }

  /** O aviso assinado que vai no fim do instalador. Lê só esse pedaço do arquivo. */
  async notice(url, size) {
    if (!size) {
      const first = await this.get(url, { headers: { range: "bytes=0-0" } });
      await first.body?.cancel();
      size = first.status === 206 ? Number(/\/(\d+)$/.exec(first.headers.get("content-range") ?? "")?.[1]) : 0;
      if (!Number.isSafeInteger(size) || size <= 0) return null;
    }
    const part = await this.get(url, { headers: { range: `bytes=${Math.max(0, size - TAIL)}-${size - 1}` } });
    if (part.status !== 206) {
      await part.body?.cancel();
      return undefined;
    }
    return readSeal(Buffer.from(await part.arrayBuffer()), this.publicKey);
  }

  /** O caminho longo: basta o instalador na release, com qualquer nome e qualquer tag, porque o aviso assinado vai dentro dele. */
  async fromList(tag) {
    const res = await this.get(`${this.api}?per_page=5`, { headers: { accept: "application/vnd.github+json" } });
    if (!res.ok) return null;
    const list = await res.json();
    if (!Array.isArray(list)) return null;
    this.reached = true;
    // A lista do GitHub demora até um minuto para mostrar uma release nova: só dá por conferida a que já está nela.
    if (tag && list.some((r) => r?.tag_name === tag)) this.tag = tag;
    const files = list
      .flatMap((r) => (Array.isArray(r?.assets) ? r.assets : []))
      .filter((a) => /\.exe$/i.test(a?.name) && Number.isSafeInteger(a.size) && a.size > 0 && String(a.browser_download_url).startsWith(`${this.releases}/download/`))
      .slice(0, 5);
    let best = null;
    for (const { browser_download_url: url, size, updated_at } of files) {
      const id = `${url} ${size} ${updated_at}`;
      if (!this.seen.has(id)) {
        const notice = await this.notice(url, size);
        if (notice === undefined) continue;
        this.seen.set(id, notice);
      }
      const found = this.seen.get(id);
      if (found && this.wanted(found) && (!best || newer(found.version, best.found.version))) best = { found, url };
    }
    return best;
  }

  /** Avisa já e baixa por trás. Uma versão de cada vez. */
  bring({ found, url }) {
    if (this.downloading || Date.now() < this.retryAt) return;
    const show = (percent, failed = false) => {
      // Com uma versão pronta para instalar, o aviso continua sendo o dela até a mais nova terminar.
      this.coming = { version: found.version, notes: found.notes, percent, failed };
      if (!this.ready) this.onChange();
    };
    show(0);
    this.downloading = this.download(found, url, (percent) => show(percent))
      .then(
        (file) => {
          this.pending = null;
          this.coming = null;
          this.fails = 0;
          this.ready = { version: found.version, notes: found.notes, path: file, sha256: found.sha256 };
          this.onChange();
        },
        (error) => {
          console.error("Atualização não baixada", error.message);
          this.retryAt = Date.now() + RETRY[Math.min(this.fails++, RETRY.length - 1)];
          show(this.coming?.percent ?? 0, true);
        },
      )
      .finally(() => (this.downloading = null));
  }

  /** Copia para a pasta do programa e só aceita se for exatamente o arquivo assinado. Se cair no meio, a próxima vez continua de onde parou. */
  async download(found, url, onPercent) {
    const to = path.join(this.store, found.file);
    const part = `${to}.parte`;
    await fs.promises.mkdir(this.store, { recursive: true });
    // Baixada da última vez que o app abriu, e a pessoa ainda não atualizou.
    if ((await fs.promises.stat(to).catch(() => null))?.size === found.size && (await digest(to)) === found.sha256) return to;
    const hash = crypto.createHash("sha256");
    let have = (await fs.promises.stat(part).catch(() => null))?.size ?? 0;
    if (have > found.size) have = 0;
    this.abort = new AbortController();
    let alarm;
    const alive = () => {
      clearTimeout(alarm);
      alarm = setTimeout(() => this.abort.abort(new Error("A internet parou")), STALL);
    };
    alive();
    try {
      if (have < found.size) {
        const res = await this.get(url, { signal: this.abort.signal, headers: { range: `bytes=${have}-${found.size - 1}` } });
        if (!res.ok || !res.body) throw Error(`O GitHub respondeu ${res.status}`);
        if (res.status !== 206) have = 0;
        if (have) await pipeline(fs.createReadStream(part, { end: have - 1 }), async (chunks) => {
          for await (const chunk of chunks) hash.update(chunk);
        });
        let shown = -1;
        // O aviso no fim do arquivo não faz parte do que foi assinado: só o programa em si é guardado.
        await pipeline(
          Readable.fromWeb(res.body),
          async function* (chunks) {
            for await (const chunk of chunks) {
              alive();
              const own = chunk.subarray(0, Math.max(0, found.size - have));
              if (!own.length) continue;
              have += own.length;
              hash.update(own);
              yield own;
              const percent = Math.floor((have / found.size) * 100);
              if (percent !== shown) onPercent((shown = percent));
            }
          },
          fs.createWriteStream(part, { flags: have ? "a" : "w", mode: 0o700 }),
        );
      } else await pipeline(fs.createReadStream(part), async (chunks) => {
        for await (const chunk of chunks) hash.update(chunk);
      });
    } finally {
      clearTimeout(alarm);
    }
    if (hash.digest("hex") !== found.sha256) {
      await fs.promises.rm(part, { force: true });
      throw Error("O arquivo não é o que foi assinado");
    }
    await fs.promises.rename(part, to);
    // A versão pronta anterior só sai depois que a nova já pode tomar o lugar.
    for (const name of await fs.promises.readdir(this.store)) if (name !== found.file) await fs.promises.rm(path.join(this.store, name), { recursive: true, force: true }).catch(() => {});
    return to;
  }

  /** Confere de novo logo antes de executar. */
  async verified() {
    if (!this.ready) return null;
    return (await digest(this.ready.path)) === this.ready.sha256 ? this.ready.path : null;
  }

  /** Abre o instalador sem janelas. Ele espera o programa fechar, troca os arquivos e abre a versão nova. Devolve a mensagem de erro, ou null. */
  async launch() {
    const file = await this.verified();
    if (!file) {
      // O aviso não fecha, então a pessoa não pode ficar presa a um arquivo estragado: baixa outra vez.
      this.ready = null;
      this.tag = null;
      this.onChange();
      void this.check(true);
      return "O arquivo da atualização estragou. Estou baixando de novo, tente daqui a pouco.";
    }
    const child = spawn(file, ["/S"], { detached: true, stdio: "ignore", cwd: path.dirname(file) });
    const failed = await new Promise((done) => {
      child.once("spawn", () => done(null));
      child.once("error", done);
    });
    if (failed) {
      console.error("Atualização", failed.message);
      return "O Windows não deixou abrir o instalador. Tente de novo ou baixe a versão nova no GitHub.";
    }
    child.unref();
    return null;
  }
}

module.exports = { Updater, newer, readManifest, readSeal, seal };

const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");

/** Só vale o que foi assinado com a chave particular correspondente, que nunca vai no programa. */
const PUBLIC_KEY = "MCowBQYDK2VwAyEAuyz/ZZZ5gyJbvwkZdUTN4STFYNotoiK9wauX4M9C5xM=";
const MANIFEST = "platify-atualizacao.json";
/** De quanto em quanto tempo pergunta ao GitHub. */
const EVERY = 30 * 60_000;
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

/** Vigia uma pasta deste PC e a página de versões do GitHub. A versão nova é copiada para uma pasta do programa e só essa cópia, já conferida, é executada. */
class Updater {
  /** `releases`: página de versões do GitHub, de onde vem a atualização de quem baixou por lá. `api`: a mesma lista, para programas. */
  constructor({ folder, releases, api, store, current, publicKey, onReady }) {
    Object.assign(this, { folder, releases, api, store, current, publicKey, onReady });
    this.asked = 0;
    /** Instaladores do GitHub cujo aviso já foi lido: só os novos são consultados de novo. */
    this.seen = new Map();
    this.ready = null;
    this.checking = null;
    /** A última conferência chegou a falar com o GitHub */
    this.reached = false;
    /** Arquivo que já foi recusado: só é lido de novo se mudar. */
    this.rejected = null;
  }

  start(every = 60_000) {
    void this.check();
    this.timer = setInterval(() => void this.check(), every);
  }

  stop() {
    clearInterval(this.timer);
  }

  /** Pedida pela pessoa, a conferência no GitHub não espera a hora marcada. */
  check(now = false) {
    this.checking ??= this.look(now)
      .catch((error) => console.error("Atualização não verificada", error.message))
      .finally(() => (this.checking = null));
    return this.checking;
  }

  async look(now) {
    this.reached = false;
    const wanted = this.ready?.version ?? this.current;
    if (await this.fromFolder(wanted)) return;
    if (this.releases && (now || Date.now() - this.asked > EVERY)) {
      this.asked = Date.now();
      if (await this.fromReleases(this.ready?.version ?? this.current)) return;
    }
    // Depois de atualizar, o instalador guardado não serve mais. Se ainda estiver em uso, fica para a próxima.
    if (!this.ready) await fs.promises.rm(this.store, { recursive: true, force: true }).catch(() => {});
  }

  async fromFolder(wanted) {
    const text = await fs.promises.readFile(path.join(this.folder, MANIFEST), "utf8").catch(() => null);
    const found = text && readManifest(text, this.publicKey);
    if (!found || !newer(found.version, wanted)) return false;
    const from = path.join(this.folder, found.file);
    const stat = await fs.promises.stat(from).catch(() => null);
    if (!stat?.isFile()) return false;
    const mark = `${found.sha256} ${stat.size} ${stat.mtimeMs}`;
    if (mark === this.rejected) return false;
    if (await this.keep(found, fs.createReadStream(from))) return true;
    // Ainda sendo copiado para a pasta, ou não é o arquivo assinado.
    this.rejected = mark;
    return false;
  }

  /**
   * Basta o instalador na release, com qualquer nome e qualquer tag: o aviso assinado vai dentro dele.
   * Lê só o fim do arquivo para saber a versão e baixa o resto apenas quando ela é nova.
   */
  async fromReleases(wanted) {
    const get = (url, ms, headers) => fetch(url, { signal: AbortSignal.timeout(ms), headers: { "user-agent": "Platin.ai", ...headers } });
    const res = await get(`${this.api}?per_page=5`, 15_000, { accept: "application/vnd.github+json" });
    if (!res.ok) return false;
    const list = await res.json();
    this.reached = true;
    const files = (Array.isArray(list) ? list : [])
      .flatMap((r) => (Array.isArray(r?.assets) ? r.assets : []))
      .filter((a) => /\.exe$/i.test(a?.name) && Number.isSafeInteger(a.size) && String(a.browser_download_url).startsWith(`${this.releases}/download/`))
      .slice(0, 5);
    let best = null;
    for (const { browser_download_url: url, size, updated_at } of files) {
      const id = `${url} ${size} ${updated_at}`;
      if (!this.seen.has(id)) {
        const part = await get(url, 30_000, { range: `bytes=${Math.max(0, size - TAIL)}-${size - 1}` });
        if (part.status !== 206) {
          await part.body?.cancel();
          continue;
        }
        this.seen.set(id, readSeal(Buffer.from(await part.arrayBuffer()), this.publicKey));
      }
      const found = this.seen.get(id);
      if (found?.size && newer(found.version, best?.found.version ?? wanted)) best = { found, url };
    }
    if (!best) return false;
    const file = await get(best.url, 20 * 60_000);
    return file.ok && Boolean(file.body) && this.keep(best.found, Readable.fromWeb(file.body));
  }

  /** Copia para a pasta do programa e só aceita se for exatamente o arquivo assinado. */
  async keep(found, source) {
    await fs.promises.rm(this.store, { recursive: true, force: true });
    await fs.promises.mkdir(this.store, { recursive: true });
    const to = path.join(this.store, found.file);
    const hash = crypto.createHash("sha256");
    // O aviso no fim do arquivo não faz parte do que foi assinado: só o programa em si é guardado.
    let left = found.size ?? Infinity;
    await pipeline(
      source,
      async function* (chunks) {
        for await (const chunk of chunks) {
          if (left <= 0) continue;
          const own = chunk.length > left ? chunk.subarray(0, left) : chunk;
          left -= own.length;
          hash.update(own);
          yield own;
        }
      },
      fs.createWriteStream(to, { mode: 0o700 }),
    );
    if (hash.digest("hex") !== found.sha256) {
      await fs.promises.rm(to, { force: true });
      return false;
    }
    this.ready = { version: found.version, notes: found.notes, path: to, sha256: found.sha256 };
    this.onReady(this.ready);
    return true;
  }

  /** Confere de novo logo antes de executar. */
  async verified() {
    if (!this.ready) return null;
    const hash = crypto.createHash("sha256");
    await pipeline(fs.createReadStream(this.ready.path), hash).catch(() => {});
    return hash.digest("hex") === this.ready.sha256 ? this.ready.path : null;
  }

  /** Abre o instalador sem janelas. Ele espera o programa fechar, troca os arquivos e abre a versão nova. Devolve a mensagem de erro, ou null. */
  async launch() {
    const file = await this.verified();
    if (!file) return "O arquivo da atualização mudou. Peça a versão nova outra vez.";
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

module.exports = { MANIFEST, Updater, newer, readManifest, readSeal, seal };

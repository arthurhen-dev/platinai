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
const EVERY = 6 * 60 * 60_000;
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
    return { version: m.version, file: m.file, sha256: m.sha256, notes: Array.isArray(m.notes) ? m.notes.filter((n) => typeof n === "string").slice(0, 8) : [] };
  } catch {
    return null;
  }
}

/** Vigia uma pasta deste PC e a página de versões do GitHub. A versão nova é copiada para uma pasta do programa e só essa cópia, já conferida, é executada. */
class Updater {
  /** `releases`: página de versões do GitHub, de onde vem a atualização de quem baixou por lá. */
  constructor({ folder, releases, store, current, publicKey, onReady }) {
    Object.assign(this, { folder, releases, store, current, publicKey, onReady });
    this.asked = 0;
    this.ready = null;
    this.checking = null;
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

  /** O GitHub troca os espaços do nome por pontos. A assinatura vale igual, venha de onde vier. */
  async fromReleases(wanted) {
    const get = (url, ms) => fetch(url, { signal: AbortSignal.timeout(ms), headers: { "user-agent": "Platin.ai" } });
    const res = await get(`${this.releases}/latest/download/${MANIFEST}`, 15_000);
    if (!res.ok) return false;
    const found = readManifest((await res.text()).slice(0, 20_000), this.publicKey);
    if (!found || !newer(found.version, wanted)) return false;
    const file = await get(`${this.releases}/download/v${found.version}/${found.file.replaceAll(" ", ".")}`, 20 * 60_000);
    return file.ok && Boolean(file.body) && this.keep(found, Readable.fromWeb(file.body));
  }

  /** Copia para a pasta do programa e só aceita se for exatamente o arquivo assinado. */
  async keep(found, source) {
    await fs.promises.rm(this.store, { recursive: true, force: true });
    await fs.promises.mkdir(this.store, { recursive: true });
    const to = path.join(this.store, found.file);
    const hash = crypto.createHash("sha256");
    await pipeline(
      source,
      async function* (chunks) {
        for await (const chunk of chunks) {
          hash.update(chunk);
          yield chunk;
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

module.exports = { MANIFEST, Updater, newer, readManifest };

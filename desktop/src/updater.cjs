const { execFile, spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { idOf, indexOf, readMap } = require("./partes.cjs");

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
/**
 * Em cada sistema: o nome que o publicar.yml dá ao arquivo na release, o nome dele guardado aqui e onde vai o aviso assinado.
 * O instalador do Windows leva o aviso no próprio fim. O .zip do Mac não pode ter nada depois do fim, então o aviso é um arquivo ao lado.
 */
const KINDS = {
  win32: { asset: "Instalar.Platify.exe", name: (v) => `Instalar Platify ${v}.exe`, stored: /^Instalar Platify \d+\.\d+\.\d+\.exe$/, listed: /\.exe$/i, beside: "" },
  darwin: { asset: "Platin.ai.Mac.zip", name: (v) => `Platin.ai Mac ${v}.zip`, stored: /^Platin\.ai Mac \d+\.\d+\.\d+\.zip$/, listed: /\.Mac\.zip$/i, beside: ".aviso" },
};
const kindOf = (platform) => KINDS[platform] ?? KINDS.win32;
/** O instalador publicado leva o próprio aviso assinado no fim do arquivo: aviso, marca e tamanho do aviso. */
const MARK = Buffer.from("PLATINAI-AVISO-1");
const TAIL = 64 * 1024;
/** Quantos trechos baixar ao mesmo tempo, o tamanho máximo de cada um e o buraco que não vale um pedido separado. */
const LANES = 6;
const STRETCH = 4 * 1024 * 1024;
const GAP = 64 * 1024;

/** "0.10.0" vem depois de "0.9.3". */
function newer(a, b) {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/** Lê o aviso de versão e confere a assinatura. Devolve null para qualquer coisa fora do esperado. */
function readManifest(text, publicKey = PUBLIC_KEY, kind = KINDS.win32) {
  try {
    const { dados, assinatura } = JSON.parse(text);
    const key = crypto.createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" });
    if (!crypto.verify(null, Buffer.from(dados), key, Buffer.from(assinatura, "base64"))) return null;
    const m = JSON.parse(dados);
    if (!/^\d+\.\d+\.\d+$/.test(m.version) || m.file !== kind.name(m.version) || !/^[0-9a-f]{64}$/.test(m.sha256)) return null;
    const size = Number.isSafeInteger(m.size) && m.size > 0 ? m.size : null;
    // A lista de partes fica logo depois do programa. As versões antigas do app não a conhecem e baixam tudo.
    const map = size && Number.isSafeInteger(m.map?.size) && m.map.size > 0 && m.map.size < 4 * 1024 * 1024 && /^[0-9a-f]{64}$/.test(m.map.sha256) ? { size: m.map.size, sha256: m.map.sha256 } : null;
    return { version: m.version, file: m.file, sha256: m.sha256, size, map, notes: Array.isArray(m.notes) ? m.notes.filter((n) => typeof n === "string").slice(0, 8) : [] };
  } catch {
    return null;
  }
}

/** Junta a lista de partes e o aviso assinado ao fim do instalador. O Windows ignora o que vem depois do programa. */
const seal = (exe, manifest, map = Buffer.alloc(0)) => {
  const text = Buffer.from(manifest);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(text.length);
  return Buffer.concat([exe, map, text, MARK, length]);
};
/** Acha o aviso no fim de um instalador. */
function readSeal(tail, publicKey, kind) {
  const mark = tail.length - 4 - MARK.length;
  if (mark < 0 || !tail.subarray(mark, mark + MARK.length).equals(MARK)) return null;
  const length = tail.readUInt32LE(tail.length - 4);
  return length <= mark ? readManifest(tail.subarray(mark - length, mark).toString("utf8"), publicKey, kind) : null;
}

async function digest(file) {
  const hash = crypto.createHash("sha256");
  await pipeline(fs.createReadStream(file), hash).catch(() => {});
  return hash.digest("hex");
}

/** Espera o programa fechar, põe a versão nova no lugar e abre. Se a troca falhar, a antiga volta. $1 processo, $2 app em uso, $3 app novo. */
const SWAP = `
while /bin/kill -0 "$1" 2>/dev/null; do /bin/sleep 0.2; done
/bin/rm -rf "$2.antigo"
if /bin/mv "$2" "$2.antigo"; then
  if /bin/mv "$3" "$2"; then /bin/rm -rf "$2.antigo"; else /bin/rm -rf "$2"; /bin/mv "$2.antigo" "$2"; fi
fi
/usr/bin/open "$2"
`;
const run = (file, args) => new Promise((done, fail) => execFile(file, args, { timeout: 5 * 60_000 }, (error, stdout) => (error ? fail(error) : done(stdout))));

/**
 * No Mac não há instalador: o .zip já conferido é aberto ao lado e troca de lugar com o app em uso depois que ele fecha.
 * Devolve a mensagem de erro, ou null. Tudo que pode falhar é feito antes de o programa fechar.
 */
async function swapMac(zip, version, bundle = path.resolve(process.execPath, "../../.."), pid = process.pid) {
  const fresh = path.join(path.dirname(zip), "nova");
  try {
    if (!bundle.endsWith(".app") || bundle.includes("/AppTranslocation/")) return "Mova o Platin.ai para a pasta Aplicativos e tente novamente.";
    await fs.promises.access(path.dirname(bundle), fs.constants.W_OK);
    await fs.promises.rm(fresh, { recursive: true, force: true });
    await run("/usr/bin/ditto", ["-x", "-k", zip, fresh]);
    const app = path.join(fresh, "Platin.ai.app");
    await run("/usr/bin/codesign", ["--verify", "--deep", "--strict", app]);
    const found = (await run("/usr/bin/plutil", ["-extract", "CFBundleShortVersionString", "raw", path.join(app, "Contents/Info.plist")])).trim();
    if (found !== version) throw Error(`Veio a versão ${found}`);
    spawn("/bin/sh", ["-c", SWAP, "platin", String(pid), bundle, app], { detached: true, stdio: "ignore", cwd: "/" }).unref();
    return null;
  } catch (error) {
    console.error("Atualização", error.message);
    return error.code === "EACCES" || error.code === "EPERM" ? "Sem permissão para atualizar. Mova o Platin.ai para a pasta Aplicativos e tente novamente." : "Não foi possível atualizar. Tente novamente ou baixe a nova versão no GitHub.";
  }
}

/** Vigia a página de versões do GitHub: todo mundo, o dono do app incluído, só recebe o que foi publicado lá. A versão nova é copiada para uma pasta do programa e só essa cópia, já conferida, é executada. */
class Updater {
  /**
   * `releases`: página de versões do GitHub, de onde vem a atualização de quem baixou por lá. `api`: a mesma lista, para programas.
   * `onChange` é chamado quando aparece versão nova, a cada 1% baixado, quando ela fica pronta e se o download falha.
   */
  constructor({ releases, api, store, current, publicKey, onChange = () => {}, visible = () => true, platform = process.platform }) {
    Object.assign(this, { releases, api, store, current, publicKey, onChange, visible, platform, kind: kindOf(platform) });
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
      const url = `${this.releases}/download/${encodeURIComponent(tag)}/${this.kind.asset}`;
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
    if (!this.ready) await this.tidy([]);
  }

  /**
   * Limpa a pasta, menos o que é para ficar. O instalador da versão em uso sempre fica: a próxima atualização copia dele o que não mudou.
   * O que ainda estiver aberto sai na próxima vez.
   */
  async tidy(keep) {
    const stay = new Set([...keep, this.kind.name(this.current)]);
    for (const name of await fs.promises.readdir(this.store).catch(() => [])) if (!stay.has(name)) await fs.promises.rm(path.join(this.store, name), { recursive: true, force: true }).catch(() => {});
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
    if (this.kind.beside) {
      const res = await this.get(url + this.kind.beside);
      if (res.ok) return readSeal(Buffer.from(await res.arrayBuffer()), this.publicKey, this.kind);
      await res.body?.cancel();
      return undefined;
    }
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
    return readSeal(Buffer.from(await part.arrayBuffer()), this.publicKey, this.kind);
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
      .filter((a) => this.kind.listed.test(a?.name) && Number.isSafeInteger(a.size) && a.size > 0 && String(a.browser_download_url).startsWith(`${this.releases}/download/`))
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
    if (found.map && this.whole !== found.version) {
      try {
        return await this.piece(found, url, to, onPercent);
      } catch (error) {
        // Sem internet, tenta de novo do mesmo jeito. Qualquer outra coisa: baixa inteiro, como sempre foi.
        if (!error.odd) throw error;
        console.error("Atualização por partes não serviu", error.message);
        this.whole = found.version;
      }
    }
    const hash = crypto.createHash("sha256");
    let have = (await fs.promises.stat(part).catch(() => null))?.size ?? 0;
    if (have > found.size) have = 0;
    const { alive, rest } = this.watch();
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
      rest();
    }
    if (hash.digest("hex") !== found.sha256) {
      await fs.promises.rm(part, { force: true });
      throw Error("O arquivo não é o que foi assinado");
    }
    await fs.promises.rename(part, to);
    // A versão pronta anterior só sai depois que a nova já pode tomar o lugar.
    await this.tidy([found.file]);
    return to;
  }

  /** Internet parada no meio do download não fica esperando para sempre. */
  watch() {
    this.abort = new AbortController();
    const { abort } = this;
    let alarm;
    const alive = () => {
      clearTimeout(alarm);
      alarm = setTimeout(() => abort.abort(new Error("A internet parou")), STALL);
    };
    alive();
    return { signal: abort.signal, alive, rest: () => clearTimeout(alarm) };
  }

  /**
   * Monta a versão nova com as partes que este PC já tem, do instalador anterior, e baixa só as que faltam, várias ao mesmo tempo.
   * Se cair no meio, as que já chegaram valem na próxima vez. No fim, o arquivo inteiro precisa ser exatamente o assinado.
   */
  async piece(found, url, to, onPercent) {
    const odd = (message) => Object.assign(new Error(message), { odd: true });
    const part = `${to}.partes`;
    const { signal, alive, rest } = this.watch();
    let file = null;
    try {
      // A lista vem logo depois do instalador ou, no Mac, no começo do arquivo do aviso.
      const from = this.kind.beside ? 0 : found.size;
      const list = await this.get(url + this.kind.beside, { signal, headers: { range: `bytes=${from}-${from + found.map.size - 1}` } });
      if (list.status === 200 || list.status === 416) throw odd("O servidor não entrega trechos");
      if (list.status !== 206) throw Error(`O GitHub respondeu ${list.status}`);
      const map = Buffer.from(await list.arrayBuffer());
      if (crypto.createHash("sha256").update(map).digest("hex") !== found.map.sha256) throw odd("A lista de partes não é a assinada");
      const parts = readMap(map, found.size);
      if (!parts) throw odd("A lista de partes não fecha com o arquivo");
      // O GitHub manda para outro endereço. Ir direto a ele poupa uma ida e volta por trecho.
      let direct = (!this.kind.beside && list.url) || url;

      const index = new Map();
      for (const name of await fs.promises.readdir(this.store)) if (this.kind.stored.test(name) && name !== found.file) await indexOf(path.join(this.store, name), index).catch(() => {});
      const begun = (await fs.promises.stat(part).catch(() => null))?.size === found.size;
      file = await fs.promises.open(part, begun ? "r+" : "w+", 0o700);
      if (!begun) await file.truncate(found.size);
      const open = new Map();
      const read = async (handle, at, length) => {
        const bytes = Buffer.alloc(length);
        const { bytesRead } = await handle.read(bytes, 0, length, at);
        return bytesRead === length ? bytes : null;
      };
      const missing = [];
      try {
        for (const p of parts) {
          if (signal.aborted) throw signal.reason;
          if (begun) {
            const own = await read(file, p.at, p.length);
            if (own && idOf(own) === p.id) continue;
          }
          const old = index.get(p.id);
          if (old && !open.has(old.file)) open.set(old.file, await fs.promises.open(old.file, "r"));
          const bytes = old && (await read(open.get(old.file), old.at, p.length));
          if (bytes && idOf(bytes) === p.id) await file.write(bytes, 0, p.length, p.at);
          else missing.push(p);
          alive();
        }
      } finally {
        for (const handle of open.values()) await handle.close().catch(() => {});
      }

      const stretches = [];
      for (const p of missing) {
        const last = stretches.at(-1);
        if (last && p.at - last.end <= GAP && p.at + p.length - last.from <= STRETCH) {
          last.end = p.at + p.length;
          last.parts.push(p);
        } else stretches.push({ from: p.at, end: p.at + p.length, parts: [p] });
      }
      const total = stretches.reduce((n, s) => n + s.end - s.from, 0);
      let done = 0;
      let shown = -1;
      const more = (n) => {
        done += n;
        alive();
        const percent = Math.min(100, Math.floor((done / total) * 100));
        if (percent !== shown) onPercent((shown = percent));
      };
      const lane = async () => {
        for (let s = stretches.shift(); s; s = stretches.shift()) {
          const ask = (address) => this.get(address, { signal, headers: { range: `bytes=${s.from}-${s.end - 1}` } });
          let res = await ask(direct);
          // O endereço direto vence depois de alguns minutos.
          if (res.status === 403 || res.status === 404) {
            await res.body?.cancel();
            res = await ask(url);
            direct = res.url || url;
          }
          if (res.status !== 206 || !res.body) {
            await res.body?.cancel();
            throw res.status === 200 ? odd("O servidor não entrega trechos") : Error(`O GitHub respondeu ${res.status}`);
          }
          const got = [];
          for await (const bytes of Readable.fromWeb(res.body)) {
            got.push(bytes);
            more(bytes.length);
          }
          const bytes = Buffer.concat(got);
          for (const p of s.parts) {
            const own = bytes.subarray(p.at - s.from, p.at - s.from + p.length);
            if (own.length !== p.length) throw Error("O trecho veio incompleto");
            if (idOf(own) !== p.id) throw odd("Um trecho não é o que foi assinado");
            await file.write(own, 0, own.length, p.at);
          }
        }
      };
      this.spared = found.size - total;
      await Promise.all(Array.from({ length: LANES }, lane)).catch((error) => {
        // Uma fila que falha para as outras, senão elas escreveriam em um arquivo já fechado.
        this.abort.abort(error);
        throw error;
      });
      await file.close();
      file = null;
      if ((await digest(part)) !== found.sha256) throw odd("O arquivo montado não é o que foi assinado");
      await fs.promises.rename(part, to);
      await this.tidy([found.file]);
      return to;
    } catch (error) {
      await file?.close().catch(() => {});
      if (error.odd) await fs.promises.rm(part, { force: true }).catch(() => {});
      throw error;
    } finally {
      rest();
    }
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
      return "O arquivo da atualização está corrompido. Um novo download foi iniciado.";
    }
    if (this.platform === "darwin") return swapMac(file, this.ready.version);
    const child = spawn(file, ["/S"], { detached: true, stdio: "ignore", cwd: path.dirname(file) });
    const failed = await new Promise((done) => {
      child.once("spawn", () => done(null));
      child.once("error", done);
    });
    if (failed) {
      console.error("Atualização", failed.message);
      return "O Windows bloqueou o instalador. Tente novamente ou baixe a nova versão no GitHub.";
    }
    child.unref();
    return null;
  }
}

module.exports = { KINDS, Updater, newer, readManifest, readSeal, seal, swapMac };

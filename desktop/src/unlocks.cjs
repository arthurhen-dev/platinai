const fs = require("node:fs/promises");
const path = require("node:path");
const { parseBinaryVdf } = require("./vdf.cjs");

/**
 * Descobre conquistas novas pelos arquivos que o próprio cliente da Steam grava em appcache/stats.
 * Só lê. Não abre o processo do jogo, não usa a rede e não altera nada.
 */
const LANGUAGES = ["brazilian", "portuguese", "english"];
const isMap = (v) => v instanceof Map;

/** Chaves dentro do objeto raiz, que às vezes vem embrulhado em um nível com o nome do app. */
const inner = (root) => (root.size === 1 && isMap([...root.values()][0]) ? [...root.values()][0] : root);

const localized = (value) => {
  if (typeof value === "string") return value;
  if (!isMap(value)) return "";
  for (const l of LANGUAGES) if (typeof value.get(l) === "string" && value.get(l)) return value.get(l);
  return "";
};

/** UserGameStatsSchema_<app>.bin: "grupo/bit" → dados da conquista */
function readSchema(buffer) {
  const stats = inner(parseBinaryVdf(buffer)).get("stats");
  const out = new Map();
  if (!isMap(stats)) return out;
  for (const [group, stat] of stats) {
    const bits = isMap(stat) ? stat.get("bits") : null;
    if (!isMap(bits)) continue;
    for (const [bit, entry] of bits) {
      if (!isMap(entry) || typeof entry.get("name") !== "string") continue;
      const display = isMap(entry.get("display")) ? entry.get("display") : new Map();
      const file = (key) => (typeof display.get(key) === "string" && /^[\w-]+\.(jpg|png)$/i.test(display.get(key)) ? display.get(key) : null);
      out.set(`${group}/${bit}`, {
        apiName: entry.get("name"),
        name: localized(display.get("name")) || entry.get("name"),
        description: localized(display.get("desc")),
        hidden: Number(display.get("hidden")) === 1,
        icon: file("icon"),
        iconGray: file("icon_gray"),
      });
    }
  }
  return out;
}

/** UserGameStats_<conta>_<app>.bin: "grupo/bit" → horário em segundos (0 quando a Steam não informa) */
function readUnlocked(buffer) {
  const out = new Map();
  for (const [group, stat] of inner(parseBinaryVdf(buffer))) {
    if (!isMap(stat)) continue;
    const data = stat.get("data");
    const times = isMap(stat.get("AchievementTimes")) ? stat.get("AchievementTimes") : null;
    // Contadores comuns também têm "data"; só grupos de conquistas têm horários.
    if (!times || typeof data !== "number") continue;
    for (let bit = 0; bit < 32; bit++) {
      if ((data >>> bit) & 1) out.set(`${group}/${bit}`, Number(times.get(String(bit)) ?? 0));
    }
  }
  return out;
}

const iconUrl = (appId, file) => (file ? `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${appId}/${file}` : null);

/** Acompanha um jogo por vez. `onUnlock` recebe cada conquista nova com o instante em que a Steam gravou o arquivo. */
class UnlockWatcher {
  constructor({ onUnlock, every = 1000 }) {
    this.onUnlock = onUnlock;
    this.every = every;
    this.run = null;
  }

  /** @param {{ steamDir: string, accountId: number | null, appId: number }} game */
  async start({ steamDir, accountId, appId }) {
    this.stop();
    const run = { appId, dir: path.join(steamDir, "appcache", "stats"), accountId, since: Date.now() - 120_000, stamp: "", known: null, schema: new Map(), timer: null };
    this.run = run;
    await this.check(run);
    const loop = async () => {
      if (this.run !== run) return;
      await this.check(run);
      if (this.run === run) run.timer = setTimeout(loop, this.every);
    };
    run.timer = setTimeout(loop, this.every);
  }

  stop() {
    if (this.run) clearTimeout(this.run.timer);
    this.run = null;
  }

  async find(run) {
    if (run.accountId) return path.join(run.dir, `UserGameStats_${run.accountId}_${run.appId}.bin`);
    // Sem a conta ativa, usa o arquivo mais recente deste jogo.
    const pattern = new RegExp(`^UserGameStats_\\d+_${run.appId}\\.bin$`);
    let best = null;
    for (const name of await fs.readdir(run.dir)) {
      if (!pattern.test(name)) continue;
      const file = path.join(run.dir, name);
      const { mtimeMs } = await fs.stat(file);
      if (!best || mtimeMs > best.mtimeMs) best = { file, mtimeMs };
    }
    return best?.file ?? null;
  }

  async check(run) {
    try {
      const file = await this.find(run);
      if (!file) throw Object.assign(new Error("sem arquivo"), { code: "ENOENT" });
      const { mtimeMs, size } = await fs.stat(file);
      const stamp = `${mtimeMs}/${size}`;
      if (stamp === run.stamp) return;
      const now = readUnlocked(await fs.readFile(file));
      run.stamp = stamp;
      const before = run.known;
      run.known = now;
      // A primeira leitura só marca o que já estava feito.
      if (!before) return;
      for (const [key, seconds] of now) {
        if (before.has(key)) continue;
        // Conquistas antigas trazidas de outro PC não são novidade.
        if (seconds && seconds * 1000 < run.since) continue;
        const info = await this.describe(run, key);
        if (info && this.run === run) this.onUnlock({ appId: run.appId, apiName: info.apiName, name: info.name, description: info.description, iconUrl: iconUrl(run.appId, info.icon), at: Math.min(mtimeMs, Date.now()) });
      }
    } catch (error) {
      // Jogo sem conquistas ainda não tem arquivo: se ele nascer agora, tudo que vier nele é novo.
      if (error.code === "ENOENT") run.known ??= new Map();
      // Qualquer outro erro costuma ser o arquivo sendo gravado neste instante; tenta de novo no próximo segundo.
    }
  }

  async describe(run, key) {
    if (!run.schema.has(key)) {
      run.schema = await fs.readFile(path.join(run.dir, `UserGameStatsSchema_${run.appId}.bin`)).then(readSchema, () => run.schema);
    }
    return run.schema.get(key) ?? null;
  }
}

module.exports = { readSchema, readUnlocked, UnlockWatcher };

const { execFile } = require("node:child_process");
const { readFile, readdir } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

/**
 * Lê o que o cliente da Steam publica sobre si mesmo: o jogo aberto, a conta ativa e a pasta de instalação.
 * Não abre, não lê e não altera o processo do jogo.
 */

/** Saída de: reg query CHAVE /v NOME */
function parseReg(text, name) {
  const m = new RegExp(`^\\s+${name}\\s+REG_(DWORD|SZ)\\s+(.+?)\\s*$`, "im").exec(text);
  if (!m) return null;
  if (m[1].toUpperCase() === "SZ") return m[2];
  const n = parseInt(m[2], 16);
  return n > 0 ? n : null;
}

/** registry.vdf no Linux e no Mac */
function parseRegistryVdf(text) {
  const m = /"RunningAppID"\s+"(\d+)"/i.exec(text);
  const id = m ? Number(m[1]) : 0;
  return id > 0 ? id : null;
}

function query(key, name) {
  return new Promise((resolve) => {
    execFile(
      path.join(process.env.SystemRoot || "C:\\Windows", "System32", "reg.exe"),
      ["query", key, "/v", name],
      { windowsHide: true, timeout: 3000 },
      (error, stdout) => resolve(error ? null : parseReg(stdout, name)),
    );
  });
}
const KEY = "HKCU\\Software\\Valve\\Steam";
const home = (...p) => path.join(os.homedir(), ...p);

const MAC = "Library/Application Support/Steam";

/** Pasta do jogo que está aberto, na lista de programas do Mac. Só o endereço do programa é lido. */
function gameFolder(list) {
  for (const line of list.split("\n")) {
    const found = /\/steamapps\/common\/([^/]+)\//i.exec(line)?.[1];
    if (found) return found;
  }
  return null;
}
const folders = new Map();
/** O número do jogo instalado nesta pasta, em qualquer biblioteca da Steam. */
async function appIdOf(folder, steamDir) {
  if (folders.has(folder)) return folders.get(folder);
  const libraries = await readFile(path.join(steamDir, "steamapps", "libraryfolders.vdf"), "utf8").catch(() => "");
  const dirs = new Set([steamDir, ...[...libraries.matchAll(/"path"\s+"([^"]+)"/g)].map((m) => m[1])]);
  for (const dir of dirs) {
    const at = path.join(dir, "steamapps");
    for (const name of await readdir(at).catch(() => [])) {
      const id = Number(/^appmanifest_(\d+)\.acf$/.exec(name)?.[1]);
      if (!id) continue;
      const text = await readFile(path.join(at, name), "utf8").catch(() => "");
      if (/"installdir"\s+"([^"]+)"/i.exec(text)?.[1].toLowerCase() !== folder.toLowerCase()) continue;
      folders.set(folder, id);
      return id;
    }
  }
  return null;
}
const programs = () => new Promise((resolve) => execFile("/bin/ps", ["-axo", "comm="], { timeout: 3000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => resolve(error ? "" : stdout)));

/** No Mac, o jogo aberto sai da lista de programas. O registro da Steam fica de reserva, e só com ela aberta: fechada, ele pode guardar um jogo antigo. */
async function macAppId(steamDir = home(MAC), list = programs) {
  const text = await list();
  const folder = gameFolder(text);
  if (folder) return appIdOf(folder, steamDir);
  if (!/\/steam_osx$/m.test(text)) return null;
  return readFile(path.join(steamDir, "registry.vdf"), "utf8").then(parseRegistryVdf, () => null);
}

function runningAppId(platform = process.platform) {
  if (platform === "win32") return query(KEY, "RunningAppID");
  if (platform === "darwin") return macAppId();
  return readFile(home(".steam/registry.vdf"), "utf8").then(parseRegistryVdf, () => null);
}

/** Pasta da Steam e conta aberta. Sem a conta, o leitor de conquistas usa o arquivo mais recente do jogo. */
async function steamInfo(platform = process.platform) {
  if (platform === "win32") {
    const [dir, accountId] = await Promise.all([query(KEY, "SteamPath"), query(`${KEY}\\ActiveProcess`, "ActiveUser")]);
    return { steamDir: path.normalize(dir ?? "C:\\Program Files (x86)\\Steam"), accountId };
  }
  return { steamDir: platform === "darwin" ? home(MAC) : home(".steam/steam"), accountId: null };
}

module.exports = { macAppId, runningAppId, steamInfo, parseReg, parseRegistryVdf };

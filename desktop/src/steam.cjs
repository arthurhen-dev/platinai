const { execFile } = require("node:child_process");
const { readFile } = require("node:fs/promises");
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

/** registry.vdf no Linux e no macOS */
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

function runningAppId(platform = process.platform) {
  if (platform === "win32") return query(KEY, "RunningAppID");
  const file = platform === "darwin" ? home("Library/Application Support/Steam/registry.vdf") : home(".steam/registry.vdf");
  return readFile(file, "utf8").then(parseRegistryVdf, () => null);
}

/** Pasta da Steam e conta aberta. Sem a conta, o leitor de conquistas usa o arquivo mais recente do jogo. */
async function steamInfo(platform = process.platform) {
  if (platform === "win32") {
    const [dir, accountId] = await Promise.all([query(KEY, "SteamPath"), query(`${KEY}\\ActiveProcess`, "ActiveUser")]);
    return { steamDir: path.normalize(dir ?? "C:\\Program Files (x86)\\Steam"), accountId };
  }
  return { steamDir: platform === "darwin" ? home("Library/Application Support/Steam") : home(".steam/steam"), accountId: null };
}

module.exports = { runningAppId, steamInfo, parseReg, parseRegistryVdf };

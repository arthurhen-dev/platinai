const fs = require("node:fs");
const path = require("node:path");
const { app, safeStorage } = require("electron");

/**
 * Até a versão 0.8 o programa usava chaves da Steam e do Supabase da própria pessoa. Hoje não usa nenhuma.
 * Isto só abre as que já estavam guardadas, para trazer os dados antigos uma vez.
 */
function oldKeys(home = app.getPath("home")) {
  try {
    if (process.platform === "linux") safeStorage.setUsePlainTextEncryption(true);
    const { supabase } = JSON.parse(safeStorage.decryptString(fs.readFileSync(path.join(app.getPath("userData"), "chaves.bin"))));
    const { url } = JSON.parse(fs.readFileSync(path.join(home, "Claude Downloads", "Platify codigo", "dados-antigos.json"), "utf8"));
    const ok = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) || (process.platform !== "win32" && /^http:\/\/localhost:\d+$/.test(url));
    return supabase && ok ? { url, key: supabase } : null;
  } catch {
    return null;
  }
}

module.exports = { oldKeys };

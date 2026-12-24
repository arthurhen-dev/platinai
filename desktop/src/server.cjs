const fs = require("node:fs");
const path = require("node:path");
const { app, net, utilityProcess } = require("electron");
const { DEFAULTS, PORT, TEST } = require("./config.cjs");

/** O servidor do Platin.ai como processo do próprio programa. Só atende este PC. */
class LocalServer {
  /** @param {{ secret: string, steamDir: string | null, old: { url: string, key: string } | null }} o */
  constructor({ secret, steamDir, old, onReady, onFail }) {
    Object.assign(this, { secret, steamDir, old });
    this.onReady = onReady;
    this.onFail = onFail;
    this.ready = false;
    this.child = null;
    this.crashes = 0;
  }

  start() {
    this.stop();
    const dir = app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "../server");
    const child = utilityProcess.fork(path.join(dir, "server.js"), [], {
      cwd: dir,
      serviceName: "Servidor do Platin.ai",
      stdio: "pipe",
      env: {
        ...process.env,
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
        HOSTNAME: "127.0.0.1",
        PORT: String(PORT),
        APP_URL: DEFAULTS.serverUrl,
        STEAM_LANGUAGE: "brazilian",
        LOCAL_DIR: app.getPath("userData"),
        LOCAL_SECRET: this.secret,
        STEAM_DIR: this.steamDir ?? "",
        TRADUTOR_DIR: path.join(dir, "tradutor"),
        OLD_SUPABASE_URL: this.old?.url ?? "",
        OLD_SUPABASE_KEY: this.old?.key ?? "",
        PLATIFY_TEST_API: TEST.steamApi ?? "",
        PLATIFY_TEST_COMMUNITY: TEST.community ?? "",
      },
    });
    this.child = child;
    // Um registro por vez, para dar para ver o que houve quando algo falha.
    const log = fs.createWriteStream(path.join(app.getPath("userData"), "servidor.log"));
    log.on("error", () => {});
    child.stdout?.pipe(log, { end: false });
    child.stderr?.pipe(log, { end: false });
    child.once("exit", (code) => {
      log.end();
      if (this.child !== child) return;
      this.child = null;
      this.ready = false;
      console.error("O servidor parou", code);
      if (++this.crashes <= 3) this.timer = setTimeout(() => this.start(), 1500);
      else this.onFail();
    });
    void this.wait(child);
  }

  async wait(child) {
    for (let i = 0; i < 480 && this.child === child; i++) {
      const ok = await net.fetch(`http://127.0.0.1:${PORT}/manifest.webmanifest`, { credentials: "omit", signal: AbortSignal.timeout(5000) }).then(
        async (r) => r.ok && (await r.json()).id === "/painel", // não usar o nome do app aqui: se ele mudar, o programa não abre
        () => false,
      );
      if (this.child !== child) return;
      if (ok) {
        this.ready = true;
        this.onReady();
        setTimeout(() => this.child === child && (this.crashes = 0), 60_000);
        return;
      }
      await new Promise((done) => setTimeout(done, 250));
    }
    if (this.child === child) this.onFail();
  }

  stop() {
    clearTimeout(this.timer);
    const child = this.child;
    this.child = null;
    this.ready = false;
    child?.kill();
  }
}

module.exports = { LocalServer };

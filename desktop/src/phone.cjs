const crypto = require("node:crypto");
const dgram = require("node:dgram");
const http = require("node:http");
const os = require("node:os");

/**
 * Porta do celular: atende só a rede de casa, só aparelhos pareados, e repassa os pedidos ao servidor do programa,
 * que continua fechado neste PC. Desligada por padrão.
 */
const COOKIE = "platin_celular";
const LOCAL = "platin_local";
const PRIVATE = /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;
const same = (a, b) => {
  const [x, y] = [a, b].map((v) => crypto.createHash("sha256").update(String(v ?? "")).digest());
  return crypto.timingSafeEqual(x, y);
};
const newSecret = () => crypto.randomBytes(24).toString("base64url");
const newCode = () => String(crypto.randomInt(0, 100_000_000)).padStart(8, "0");

/** O endereço que este PC usa para sair para a rede: evita pegar placas virtuais. Nada é enviado. */
function lanAddress() {
  const all = Object.values(os.networkInterfaces()).flatMap((list) => list ?? []).filter((i) => i.family === "IPv4" && !i.internal && PRIVATE.test(i.address)).map((i) => i.address);
  return new Promise((done) => {
    const socket = dgram.createSocket("udp4");
    const end = (value) => {
      try {
        socket.close();
      } catch {
        // Já fechado.
      }
      done(value ?? all[0] ?? null);
    };
    socket.once("error", () => end(null));
    socket.connect(9, "192.0.2.1", () => {
      const { address } = socket.address();
      end(all.includes(address) ? address : null);
    });
  });
}

const page = (title, body) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Platin.ai</title>
<style>:root{color-scheme:dark}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:linear-gradient(160deg,#1f1633,#150f24 42%,#0a0712);color:#fff;font:17px/1.5 system-ui,sans-serif;-webkit-user-select:none;user-select:none}main{width:100%;max-width:22rem}h1{font-size:1.75rem;line-height:1.15;margin:0 0 .5rem}p{margin:0;color:#cfc6e2}input,button{width:100%;box-sizing:border-box;height:56px;border-radius:28px;font:inherit;margin-top:16px}input{border:1px solid rgb(255 255 255/.38);background:#0c0915;color:#fff;text-align:center;font-size:1.5rem;letter-spacing:.15em}button{border:0;background:#ebe3ff;color:#2a1a4a;font-weight:600}.e{color:#ffb3bf;margin-top:16px}</style>
<main><h1>${title}</h1>${body}</main></html>`;
const ask = (error) =>
  page("Código de conexão", `<p>Digite o código exibido em Ajustes &gt; Celular, no Platin.ai do PC.</p><form method="post" action="/parear"><input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="9" required autofocus aria-label="Código de 8 números"><button>Conectar</button></form>${error ? `<p class="e" role="alert">${error}</p>` : ""}`);

class PhoneDoor {
  /** @param {{ port: number, target: number, local: () => string, secret: string, onSecret?: (s: string) => void }} o */
  constructor({ port, target, local, secret, address = lanAddress }) {
    Object.assign(this, { port, target, local, secret, address });
    this.code = newCode();
    this.tries = [];
    this.server = null;
  }

  async start() {
    if (this.server) return;
    const server = http.createServer((req, res) => {
      this.handle(req, res).catch(() => {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      });
    });
    await new Promise((done, fail) => {
      server.once("error", fail);
      server.listen(this.port, "0.0.0.0", done);
    });
    this.server = server;
  }

  stop() {
    this.server?.close();
    this.server?.closeAllConnections();
    this.server = null;
  }

  /** Todos os celulares precisam parear de novo. */
  renew() {
    this.secret = newSecret();
    this.code = newCode();
    this.tries = [];
    this.server?.closeAllConnections();
    return this.secret;
  }

  async state() {
    if (!this.server) return { on: false };
    const ip = await this.address();
    if (!ip) return { on: true, error: "Este PC não está em uma rede local. Conecte-o à rede e tente novamente." };
    const address = `${ip}:${this.port}`;
    return { on: true, address, link: `http://${address}/parear?c=${this.secret}`, code: this.code };
  }

  async handle(req, res) {
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "same-origin", "x-frame-options": "DENY", "x-content-type-options": "nosniff", ...headers });
      res.end(body);
    };
    // Só endereço de rede de casa: um site da internet não consegue se passar por este PC.
    const host = String(req.headers.host ?? "");
    const m = /^([\d.]+):(\d+)$/.exec(host);
    if (!m || !PRIVATE.test(m[1]) && m[1] !== "127.0.0.1" || Number(m[2]) !== this.server?.address()?.port) return send(400, "");
    const here = `http://${host}`;
    const origin = req.headers.origin;
    if (origin && origin !== here && origin !== "null") return send(403, "");
    const url = new URL(req.url, here);
    const enter = () => send(303, "", { location: "/painel", "set-cookie": `${COOKIE}=${this.secret}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000` });

    if (url.pathname === "/parear") {
      const link = url.searchParams.get("c");
      if (req.method === "GET") return link && same(link, this.secret) ? enter() : send(200, ask(link ? "Código expirado. Use o novo código exibido no PC." : ""));
      if (req.method !== "POST" || origin !== here) return send(403, "");
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 200) return send(413, "");
      }
      // São 100 milhões de códigos e poucas tentativas: adivinhar não funciona.
      this.tries = this.tries.filter((t) => Date.now() - t < 10 * 60_000);
      if (this.tries.length >= 8) return send(429, ask("Muitas tentativas. Aguarde 10 minutos ou gere outro código no PC."));
      const typed = (new URLSearchParams(body).get("codigo") ?? "").replace(/\D/g, "");
      if (typed.length === 8 && same(typed, this.code)) {
        // Cada código serve uma vez.
        this.code = newCode();
        this.tries = [];
        return enter();
      }
      this.tries.push(Date.now());
      return send(200, ask("Código incorreto. Confira o código exibido no PC."));
    }

    const cookies = String(req.headers.cookie ?? "").split(/;\s*/).filter(Boolean);
    const mine = cookies.find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
    if (!mine || !same(mine, this.secret)) {
      return req.method === "GET" && String(req.headers.accept ?? "").includes("text/html") ? send(303, "", { location: "/parear" }) : send(401, "");
    }
    // O login da Steam acontece na janela do programa, com o endereço à vista.
    if (url.pathname.startsWith("/api/auth/")) return send(200, page("Conecte a Steam no PC", "<p>Abra o Platin.ai no PC, conecte sua Steam e volte a esta tela.</p><form action=\"/painel\"><button>Continuar</button></form>"));

    const inside = `http://localhost:${this.target}`;
    const headers = { ...req.headers, host: `localhost:${this.target}` };
    for (const h of Object.keys(headers)) if (/^(x-forwarded-|forwarded$|connection$|referer$|upgrade$)/.test(h)) delete headers[h];
    if (origin === here) headers.origin = inside;
    headers.cookie = [...cookies.filter((c) => !c.startsWith(`${COOKIE}=`) && !c.startsWith(`${LOCAL}=`)), `${LOCAL}=${this.local()}`].join("; ");
    const up = http.request({ host: "127.0.0.1", port: this.target, method: req.method, path: url.pathname + url.search, headers }, (from) => {
      const out = { ...from.headers };
      delete out.connection;
      if (typeof out.location === "string" && out.location.startsWith(inside)) out.location = out.location.slice(inside.length) || "/";
      if (out["set-cookie"]) out["set-cookie"] = out["set-cookie"].filter((c) => !c.startsWith(`${LOCAL}=`));
      res.writeHead(from.statusCode, out);
      from.pipe(res);
      from.on("error", () => res.destroy());
    });
    up.on("error", () => (res.headersSent ? res.destroy() : send(502, page("O Platin.ai está abrindo", "<p>Aguarde um momento e tente novamente.</p><form action=\"/painel\"><button>Tentar novamente</button></form>"))));
    res.on("close", () => up.destroy());
    req.pipe(up);
  }
}

module.exports = { PhoneDoor, lanAddress, newSecret };

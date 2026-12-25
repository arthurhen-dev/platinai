const assert = require("node:assert/strict");
const http = require("node:http");
const test = require("node:test");
const { PhoneDoor, newSecret } = require("../src/phone.cjs");

/** Pedido cru, para poder mandar os cabeçalhos que um navegador não deixaria. */
const ask = (port, path, { method = "GET", headers = {}, body } = {}) =>
  new Promise((done, fail) => {
    const req = http.request({ host: "127.0.0.1", port, path, method, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      let text = "";
      res.on("data", (c) => (text += c)).on("end", () => done({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on("error", fail);
    req.end(body);
  });

test("só aparelho pareado passa, e nunca recebe o segredo do programa", async (t) => {
  const seen = [];
  const inside = http.createServer((req, res) => {
    seen.push({ url: req.url, headers: req.headers });
    if (req.url === "/ir") return res.writeHead(303, { location: `http://localhost:${inside.address().port}/painel` }).end();
    res.writeHead(200, { "set-cookie": ["platin_local=vazou; Path=/", "platify_tema=dark; Path=/"] }).end("dados");
  });
  await new Promise((r) => inside.listen(0, "127.0.0.1", r));
  const door = new PhoneDoor({ port: 0, target: inside.address().port, local: () => "segredo", secret: newSecret(), address: async () => "192.168.0.5" });
  t.after(() => (door.stop(), inside.close()));
  await door.start();
  const port = door.server.address().port;
  const here = `http://127.0.0.1:${port}`;
  const form = { "content-type": "application/x-www-form-urlencoded", origin: here };

  assert.equal((await ask(port, "/painel", { headers: { accept: "text/html" } })).headers.location, "/parear");
  assert.equal((await ask(port, "/api/dados")).status, 401);
  assert.equal((await ask(port, "/api/dados", { headers: { cookie: "platin_celular=errado" } })).status, 401);
  // Nomes de site e outras portas não entram, nem com o segredo certo.
  const cookie = `platin_celular=${door.secret}`;
  assert.equal((await ask(port, "/painel", { headers: { host: `site.com:${port}`, cookie } })).status, 400);
  assert.equal((await ask(port, "/painel", { headers: { origin: "https://site.com", cookie } })).status, 403);
  assert.equal(seen.length, 0);

  const wrong = await ask(port, "/parear?c=errado");
  assert.ok(!wrong.headers["set-cookie"] && wrong.text.includes("expirado"));
  const paired = await ask(port, `/parear?c=${door.secret}`);
  assert.equal(paired.headers["set-cookie"][0].split(";")[0], cookie);

  const code = door.code;
  assert.ok((await ask(port, "/parear", { method: "POST", headers: form, body: `codigo=${code.slice(0, 4)}+${code.slice(4)}` })).headers["set-cookie"]);
  assert.notEqual(door.code, code);
  assert.equal((await ask(port, "/parear", { method: "POST", headers: { ...form, origin: "https://site.com" }, body: `codigo=${door.code}` })).status, 403);
  for (let i = 0; i < 8; i++) assert.equal((await ask(port, "/parear", { method: "POST", headers: form, body: "codigo=00000000" })).status, 200);
  assert.equal((await ask(port, "/parear", { method: "POST", headers: form, body: `codigo=${door.code}` })).status, 429);

  const ok = await ask(port, "/painel?a=1", { headers: { cookie: `${cookie}; platin_local=falso; tema=x`, origin: here, "x-forwarded-host": "site.com" } });
  assert.equal(ok.text, "dados");
  assert.deepEqual(ok.headers["set-cookie"], ["platify_tema=dark; Path=/"]);
  const got = seen.at(-1);
  assert.equal(got.url, "/painel?a=1");
  assert.equal(got.headers.cookie, "tema=x; platin_local=segredo");
  assert.equal(got.headers.origin, `http://localhost:${inside.address().port}`);
  assert.equal(got.headers["x-forwarded-host"], undefined);
  assert.equal((await ask(port, "/ir", { headers: { cookie } })).headers.location, "/painel");
  const before = seen.length;
  assert.ok((await ask(port, "/api/auth/steam", { headers: { cookie } })).text.includes("no PC"));
  assert.equal(seen.length, before);

  assert.deepEqual(Object.keys(await door.state()), ["on", "address", "link", "code"]);
  door.renew();
  assert.equal((await ask(port, "/api/dados", { headers: { cookie } })).status, 401);
});

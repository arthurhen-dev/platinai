const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { MANIFEST, Updater, newer, readManifest } = require("../src/updater.cjs");

const pair = crypto.generateKeyPairSync("ed25519");
const pub = pair.publicKey.export({ type: "spki", format: "der" }).toString("base64");
const sign = (m, key = pair.privateKey) => {
  const dados = JSON.stringify(m);
  return JSON.stringify({ dados, assinatura: crypto.sign(null, Buffer.from(dados), key).toString("base64") });
};
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const body = Buffer.from("programa novo");
const good = { version: "0.10.0", file: "Instalar Platify 0.10.0.exe", sha256: sha(body), notes: ["Novo"] };

test("compara versões por número", () => {
  assert.ok(newer("0.10.0", "0.9.9"));
  assert.ok(!newer("0.4.0", "0.4.0"));
  assert.ok(!newer("0.3.9", "0.4.0"));
});

test("só aceita aviso assinado e bem formado", () => {
  assert.equal(readManifest(sign(good), pub).version, "0.10.0");
  assert.equal(readManifest(sign(good, crypto.generateKeyPairSync("ed25519").privateKey), pub), null);
  assert.equal(readManifest(sign(good).replace("0.10.0", "0.11.0"), pub), null);
  assert.equal(readManifest(sign({ ...good, file: "..\\outro.exe" }), pub), null);
  assert.equal(readManifest("lixo", pub), null);
});

test("espera o arquivo chegar inteiro, recusa o trocado e confere antes de executar", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "upd-"));
  const folder = path.join(dir, "pasta");
  const seen = [];
  const u = new Updater({ folder, store: path.join(dir, "guardado"), current: "0.4.0", publicKey: pub, onReady: (r) => seen.push(r.version) });
  await u.check(); // sem pasta
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, MANIFEST), sign(good));
  await u.check(); // aviso antes do arquivo
  fs.writeFileSync(path.join(folder, good.file), "pela metade");
  await u.check();
  assert.deepEqual(seen, []);
  fs.writeFileSync(path.join(folder, good.file), body);
  await u.check();
  await u.check();
  assert.deepEqual(seen, ["0.10.0"]);
  assert.equal(await u.verified(), u.ready.path);
  fs.writeFileSync(u.ready.path, "trocado");
  assert.equal(await u.verified(), null);
  const same = new Updater({ folder, store: path.join(dir, "g2"), current: "0.10.0", publicKey: pub, onReady: () => assert.fail() });
  await same.check();
});

test("atualiza pelo GitHub com a mesma conferência", async (t) => {
  const http = require("node:http");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rel-"));
  let file = Buffer.from("trocado");
  const asked = [];
  const server = http.createServer((req, res) => {
    asked.push(req.url);
    if (req.url === `/latest/download/${MANIFEST}`) return res.end(sign(good));
    if (req.url === "/download/v0.10.0/Instalar.Platify.0.10.0.exe") return res.end(file);
    res.writeHead(404).end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const seen = [];
  const u = new Updater({ folder: path.join(dir, "nada"), releases: `http://127.0.0.1:${server.address().port}`, store: path.join(dir, "g"), current: "0.9.0", publicKey: pub, onReady: (r) => seen.push(r.version) });
  await u.check();
  assert.deepEqual(seen, []); // o arquivo não é o assinado
  await u.check();
  assert.equal(asked.length, 2); // não insiste antes da hora
  file = body;
  await u.check(true);
  assert.deepEqual(seen, ["0.10.0"]);
  assert.equal(await u.verified(), u.ready.path);
  await u.check(true);
  assert.deepEqual(seen, ["0.10.0"]);
});

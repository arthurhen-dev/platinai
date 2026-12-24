const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { MANIFEST, Updater, newer, readManifest, seal } = require("../src/updater.cjs");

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

/** GitHub de mentira: lista de versões e arquivos com leitura por partes. */
async function github(t, state) {
  const http = require("node:http");
  const server = http.createServer((req, res) => {
    const at = `http://127.0.0.1:${server.address().port}`;
    state.asked.push(`${req.url}${req.headers.range ? " parte" : ""}`);
    if (req.url.startsWith("/api")) return res.writeHead(state.status ?? 200).end(JSON.stringify(state.releases.map(({ tag, files }) => ({ tag_name: tag, assets: Object.entries(files).map(([name, b]) => ({ name, size: b.length, browser_download_url: `${state.host ?? at}/download/${tag}/${name}` })) }))));
    const [, , tag, name] = req.url.split("/");
    const file = state.releases.find((r) => r.tag === tag)?.files[name];
    if (!file) return res.writeHead(404).end();
    const range = /bytes=(\d+)-(\d+)/.exec(req.headers.range ?? "");
    if (range && !state.whole) return res.writeHead(206).end(file.subarray(Number(range[1]), Number(range[2]) + 1));
    res.end(file);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rel-"));
  const seen = [];
  const make = (current) => new Updater({ folder: path.join(dir, "nada"), releases: base, api: `${base}/api`, store: path.join(dir, `g${Math.random()}`), current, publicKey: pub, onReady: (r) => seen.push(r.version) });
  return { make, seen };
}
const big = Buffer.alloc(300_000, 7);
const release = (version, exe = big, key) => seal(exe, sign({ version, file: `Instalar Platify ${version}.exe`, sha256: sha(exe), size: exe.length, notes: ["Novo"] }, key));

test("basta o instalador na release, com qualquer nome e qualquer tag", async (t) => {
  const state = { asked: [], releases: [{ tag: "newrelease", files: { "leia.txt": Buffer.from("oi"), "MeuApp.exe": release("0.10.0") } }, { tag: "FirstRelease", files: { "velho.exe": big } }] };
  const { make, seen } = await github(t, state);
  const u = make("0.9.0");
  await u.check();
  assert.deepEqual(seen, ["0.10.0"]);
  assert.deepEqual(fs.readFileSync(u.ready.path), big); // guarda só o programa assinado, sem o aviso do fim
  assert.equal(await u.verified(), u.ready.path);
  assert.deepEqual(state.asked, ["/api?per_page=5", "/download/newrelease/MeuApp.exe parte", "/download/FirstRelease/velho.exe parte", "/download/newrelease/MeuApp.exe"]);
  await u.check();
  assert.equal(state.asked.length, 4); // não insiste antes da hora
  await u.check(true);
  assert.deepEqual(seen, ["0.10.0"]);
  state.asked.length = 0;
  await make("0.10.0").check();
  assert.ok(state.asked.every((a) => !a.startsWith("/download") || a.endsWith("parte"))); // já está em dia: não baixa o programa
});

test("escolhe a versão maior, mesmo fora de ordem", async (t) => {
  const { make, seen } = await github(t, { asked: [], releases: [{ tag: "a", files: { "a.exe": release("0.9.9") } }, { tag: "b", files: { "b.exe": release("0.10.0") } }] });
  await make("0.9.0").check();
  assert.deepEqual(seen, ["0.10.0"]);
});

test("recusa instalador trocado, de outra chave, sem aviso ou de outro endereço", async (t) => {
  const swapped = release("0.10.0");
  swapped[1000] ^= 1;
  const other = release("0.10.0", big, crypto.generateKeyPairSync("ed25519").privateKey);
  const long = Buffer.from(release("0.10.0"));
  long.writeUInt32LE(0xffffffff, long.length - 4);
  for (const file of [swapped, other, long, big, Buffer.from("MZ"), Buffer.alloc(0)]) {
    const { make, seen } = await github(t, { asked: [], releases: [{ tag: "x", files: { "x.exe": file } }] });
    await make("0.9.0").check();
    assert.deepEqual(seen, []);
  }
  for (const odd of [{ host: "https://exemplo.invalid" }, { status: 403 }, { whole: true }]) {
    const { make, seen } = await github(t, { asked: [], releases: [{ tag: "x", files: { "x.exe": release("0.10.0") } }], ...odd });
    await make("0.9.0").check();
    assert.deepEqual(seen, []);
  }
});

test("procura a cada 30 minutos e só lê de novo o instalador que mudou", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000_000 });
  const state = { asked: [], releases: [{ tag: "v0.9.0", files: { "Instalar.Platify.exe": release("0.9.0") } }] };
  const { make, seen } = await github(t, state);
  const u = make("0.9.0");
  await u.check();
  assert.deepEqual(state.asked, ["/api?per_page=5", "/download/v0.9.0/Instalar.Platify.exe parte"]);
  t.mock.timers.tick(29 * 60_000);
  await u.check();
  assert.equal(state.asked.length, 2);
  t.mock.timers.tick(2 * 60_000);
  await u.check();
  assert.deepEqual(state.asked.slice(2), ["/api?per_page=5"]); // nada novo: só a lista
  state.releases.unshift({ tag: "v0.10.0", files: { "Instalar.Platify.exe": release("0.10.0") } });
  t.mock.timers.tick(31 * 60_000);
  await u.check();
  assert.deepEqual(seen, ["0.10.0"]);
});

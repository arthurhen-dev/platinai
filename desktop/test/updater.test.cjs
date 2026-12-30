const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { mapOf, readMap } = require("../src/partes.cjs");
const { Updater, newer, readManifest, seal } = require("../src/updater.cjs");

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

/** GitHub de mentira: a última versão, a lista de versões e arquivos com leitura por partes. */
async function github(t, state) {
  const http = require("node:http");
  state.asked ??= [];
  const server = http.createServer((req, res) => {
    const at = `http://127.0.0.1:${server.address().port}`;
    state.asked.push(`${req.url}${req.headers.range ? " parte" : ""}`);
    if (req.url === "/latest") {
      if (state.latest === undefined) return res.writeHead(404).end();
      if (typeof state.latest === "number") return res.writeHead(state.latest).end();
      return res.writeHead(302, { location: `${state.host ?? at}/tag/${state.latest}` }).end();
    }
    if (req.url.startsWith("/api")) return res.writeHead(state.status ?? 200).end(JSON.stringify((state.list ?? state.releases).map(({ tag, files }) => ({ tag_name: tag, assets: Object.entries(files).map(([name, b]) => ({ name, size: b.length, browser_download_url: `${state.host ?? at}/download/${tag}/${name}` })) }))));
    const [, , tag, name] = req.url.split("/");
    const file = state.releases.find((r) => r.tag === tag)?.files[name];
    if (!file) return res.writeHead(404).end();
    const range = /bytes=(\d+)-(\d+)/.exec(req.headers.range ?? "");
    if (!range || state.whole) return res.end(file);
    const [from, to] = [Number(range[1]), Math.min(file.length - 1, Number(range[2]))];
    res.writeHead(206, { "content-range": `bytes ${from}-${to}/${file.length}` });
    const piece = file.subarray(from, to + 1);
    state.sent = (state.sent ?? 0) + piece.length;
    if (from > 0 && from < state.spoil) return res.end(Buffer.alloc(piece.length, 7));
    // A internet cai no meio do download, tantas vezes quanto pedido.
    if (state.drops && piece.length > 100_000) {
      state.drops--;
      return res.write(piece.subarray(0, 120_000), () => setTimeout(() => res.destroy(), 30));
    }
    res.end(piece);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rel-"));
  const seen = [];
  const steps = [];
  const make = (current, options) => {
    const u = new Updater({
      releases: base,
      api: `${base}/api`,
      store: path.join(dir, `g${Math.random()}`),
      current,
      publicKey: pub,
      platform: "win32",
      onChange: () => {
        steps.push(u.ready ? "pronta" : u.coming ? (u.coming.failed ? "caiu" : u.coming.percent) : "nada");
        if (u.ready && !u.coming && seen.at(-1) !== u.ready.version) seen.push(u.ready.version);
      },
      ...options,
    });
    const look = async (now) => {
      await u.check(now);
      await u.settled();
    };
    return Object.assign(u, { olhar: look });
  };
  return { make, seen, steps };
}
const big = crypto.randomBytes(300_000);
const release = (version, exe = big, key) => seal(exe, sign({ version, file: `Instalar Platify ${version}.exe`, sha256: sha(exe), size: exe.length, notes: ["Novo"] }, key));
const ASSET = "Instalar.Platify.exe";

test("acha a versão nova sem gastar a lista do GitHub, avisa antes de baixar e só então fica pronta", async (t) => {
  const state = { latest: "v0.10.0", releases: [{ tag: "v0.10.0", files: { [ASSET]: release("0.10.0") } }] };
  const { make, seen, steps } = await github(t, state);
  const u = make("0.9.0");
  await u.check();
  assert.equal(u.coming.version, "0.10.0"); // a conferência não espera o download
  assert.equal(u.reached, true);
  await u.settled();
  assert.deepEqual(seen, ["0.10.0"]);
  assert.equal(steps[0], 0);
  assert.equal(steps.at(-1), "pronta");
  assert.deepEqual(fs.readFileSync(u.ready.path), big); // guarda só o programa assinado, sem o aviso do fim
  assert.deepEqual(fs.readdirSync(u.store), ["Instalar Platify 0.10.0.exe"]);
  assert.equal(await u.verified(), u.ready.path);
  const file = `/download/v0.10.0/${ASSET} parte`;
  assert.deepEqual(state.asked, ["/latest", file, file, file]);
  await u.olhar();
  await u.olhar(true);
  assert.deepEqual(state.asked.slice(4), ["/latest", "/latest"]); // nada mudou: só a pergunta curta, sem lista e sem download
  fs.writeFileSync(u.ready.path, "trocado");
  assert.equal(await u.verified(), null); // conferido outra vez logo antes de executar
});

test("em dia, cada pergunta é uma resposta vazia", async (t) => {
  const state = { latest: "v0.9.0", releases: [{ tag: "v0.9.0", files: { [ASSET]: release("0.9.0") } }] };
  const { make, steps } = await github(t, state);
  const u = make("0.9.0");
  for (let i = 0; i < 4; i++) await u.olhar();
  assert.deepEqual(state.asked.slice(3), ["/latest", "/latest", "/latest"]);
  assert.ok(!state.asked.some((a) => a.startsWith("/api")));
  assert.deepEqual(steps, []);
  // sai uma versão: a próxima pergunta já acha
  state.releases.unshift({ tag: "v0.10.0", files: { [ASSET]: release("0.10.0") } });
  state.latest = "v0.10.0";
  await u.olhar();
  assert.equal(u.ready.version, "0.10.0");
});

test("com o app aberto pergunta a cada 30 segundos, na bandeja a cada 2 minutos, e na hora quando a pessoa volta", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_000_000_000 });
  let visible = true;
  const u = new Updater({ releases: "http://x", api: "http://x/api", store: path.join(os.tmpdir(), "nunca"), current: "0.9.0", publicKey: pub, visible: () => visible });
  let looks = 0;
  u.look = async () => {
    looks++;
    u.looked = Date.now();
  };
  const rest = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };
  const pass = async (ms) => {
    t.mock.timers.tick(ms);
    await rest();
  };
  u.start();
  await rest();
  assert.equal(looks, 1);
  await pass(29_000);
  assert.equal(looks, 1);
  await pass(1_000);
  assert.equal(looks, 2);
  visible = false;
  await pass(30_000);
  assert.equal(looks, 3);
  await pass(60_000);
  assert.equal(looks, 3); // na bandeja espera mais
  u.poke();
  await rest();
  assert.equal(looks, 4); // voltou ao app
  u.poke();
  await rest();
  assert.equal(looks, 4); // acabou de perguntar
  u.stop();
  await pass(10 * 60_000);
  assert.equal(looks, 4);
});

test("download que cai continua de onde parou, sem baixar tudo de novo", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000_000 });
  const state = { latest: "v0.10.0", drops: 1, releases: [{ tag: "v0.10.0", files: { [ASSET]: release("0.10.0") } }] };
  const { make, seen, steps } = await github(t, state);
  const u = make("0.9.0");
  await u.olhar();
  assert.equal(steps.at(-1), "caiu");
  assert.equal(u.coming.failed, true); // o aviso continua na tela
  assert.deepEqual(seen, []);
  const kept = fs.statSync(path.join(u.store, "Instalar Platify 0.10.0.exe.parte")).size;
  assert.ok(kept > 0 && kept < big.length);
  const before = state.asked.length;
  await u.olhar();
  assert.deepEqual(state.asked.slice(before), ["/latest"]); // espera um pouco antes de tentar de novo
  t.mock.timers.tick(31_000);
  steps.length = 0;
  await u.olhar();
  assert.ok(steps[1] >= Math.floor((kept / big.length) * 100)); // retomou
  assert.deepEqual(seen, ["0.10.0"]);
  assert.deepEqual(fs.readFileSync(u.ready.path), big);
});

test("app reaberto sem atualizar: usa o que já baixou, em vez de baixar de novo", async (t) => {
  const state = { latest: "v0.10.0", releases: [{ tag: "v0.10.0", files: { [ASSET]: release("0.10.0") } }] };
  const { make } = await github(t, state);
  const first = make("0.9.0");
  await first.olhar();
  state.asked.length = 0;
  const again = make("0.9.0", { store: first.store });
  await again.olhar();
  assert.equal(again.ready.version, "0.10.0");
  assert.equal(state.asked.length, 3); // a última versão e o aviso assinado, sem o programa
  fs.writeFileSync(first.ready.path, Buffer.alloc(big.length, 1));
  const third = make("0.9.0", { store: first.store });
  await third.olhar();
  assert.deepEqual(fs.readFileSync(third.ready.path), big); // o que foi trocado não vale
});

test("a versão pronta continua valendo enquanto a mais nova baixa", async (t) => {
  const state = { latest: "v0.10.0", releases: [{ tag: "v0.10.0", files: { [ASSET]: release("0.10.0") } }] };
  const { make, seen } = await github(t, state);
  const u = make("0.9.0");
  await u.olhar();
  const other = crypto.randomBytes(200_000);
  state.releases.unshift({ tag: "v0.11.0", files: { [ASSET]: release("0.11.0", other) } });
  state.latest = "v0.11.0";
  await u.check();
  assert.equal(u.ready.version, "0.10.0");
  assert.ok(await u.verified());
  await u.settled();
  assert.deepEqual(seen, ["0.10.0", "0.11.0"]);
  assert.deepEqual(fs.readdirSync(u.store), ["Instalar Platify 0.11.0.exe"]);
});

test("sem o caminho curto, basta o instalador na lista, com qualquer nome e qualquer tag", async (t) => {
  const state = { releases: [{ tag: "newrelease", files: { "leia.txt": Buffer.from("oi"), "MeuApp.exe": release("0.10.0") } }, { tag: "FirstRelease", files: { "velho.exe": big } }] };
  const { make, seen } = await github(t, state);
  await make("0.9.0").olhar();
  assert.deepEqual(seen, ["0.10.0"]);
  assert.deepEqual(state.asked, ["/latest", "/api?per_page=5", "/download/newrelease/MeuApp.exe parte", "/download/FirstRelease/velho.exe parte", "/download/newrelease/MeuApp.exe parte"]);
  state.asked.length = 0;
  await make("0.10.0").olhar();
  assert.ok(!state.asked.slice(4).length); // já está em dia: não baixa o programa
});

test("lista atrasada do GitHub: insiste até a release nova aparecer nela", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000_000 });
  const old = { tag: "v0.9.0", files: { [ASSET]: release("0.9.0") } };
  const fresh = { tag: "v0.10.0", files: { "Outro.Nome.exe": release("0.10.0") } };
  const state = { latest: "v0.10.0", list: [old], releases: [fresh, old] };
  const { make, seen } = await github(t, state);
  const u = make("0.9.0");
  await u.olhar();
  assert.deepEqual(seen, []);
  state.list = [fresh, old];
  t.mock.timers.tick(60_000);
  await u.olhar();
  assert.deepEqual(seen, []); // a lista tem limite por hora: não pergunta toda vez
  t.mock.timers.tick(61_000);
  await u.olhar();
  assert.deepEqual(seen, ["0.10.0"]);
});

test("escolhe a versão maior, mesmo fora de ordem", async (t) => {
  const { make, seen } = await github(t, { releases: [{ tag: "a", files: { "a.exe": release("0.9.9") } }, { tag: "b", files: { "b.exe": release("0.10.0") } }] });
  await make("0.9.0").olhar();
  assert.deepEqual(seen, ["0.10.0"]);
});

test("recusa instalador trocado, de outra chave, sem aviso ou de outro endereço", async (t) => {
  const swapped = release("0.10.0");
  swapped[1000] ^= 1;
  const other = release("0.10.0", big, crypto.generateKeyPairSync("ed25519").privateKey);
  const long = Buffer.from(release("0.10.0"));
  long.writeUInt32LE(0xffffffff, long.length - 4);
  for (const file of [swapped, other, long, big, Buffer.from("MZ"), Buffer.alloc(0)])
    for (const latest of ["x", undefined]) {
      const { make, seen } = await github(t, { latest, releases: [{ tag: "x", files: { [ASSET]: file } }] });
      const u = make("0.9.0");
      await u.olhar();
      assert.deepEqual(seen, []);
      assert.equal(u.ready, null);
      assert.ok(!fs.existsSync(path.join(u.store, "Instalar Platify 0.10.0.exe.parte"))); // o trocado não fica guardado
    }
  for (const odd of [{ host: "https://exemplo.invalid", latest: "x" }, { status: 403 }, { whole: true, latest: "x" }]) {
    const { make, seen } = await github(t, { releases: [{ tag: "x", files: { [ASSET]: release("0.10.0") } }], ...odd });
    await make("0.9.0").olhar();
    assert.deepEqual(seen, []);
  }
});

test("o GitHub pediu calma: para por 10 minutos, menos se a pessoa pedir", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000_000 });
  const state = { latest: 429, status: 403, releases: [] };
  const { make } = await github(t, state);
  const u = make("0.9.0");
  await u.olhar();
  const first = state.asked.length;
  t.mock.timers.tick(5 * 60_000);
  await u.olhar();
  assert.equal(state.asked.length, first);
  await u.olhar(true);
  assert.ok(state.asked.length > first);
});

/** Um programa de mentira: arquivos grandes que não mudam e um pequeno, no meio, que muda. */
const still = crypto.randomBytes(3_000_000);
const program = (changed) => Buffer.concat([still.subarray(0, 1_700_000), changed, still.subarray(1_700_000)]);
const byParts = (version, exe) => {
  const map = mapOf(exe);
  return seal(exe, sign({ version, file: `Instalar Platify ${version}.exe`, sha256: sha(exe), size: exe.length, map: { size: map.length, sha256: sha(map) }, notes: ["Novo"] }), map);
};
const one = program(crypto.randomBytes(90_000));
const two = program(crypto.randomBytes(140_000));
/** O app já atualizou uma vez: o instalador da versão em uso está guardado. */
const updated = (make, version, exe) => {
  const u = make(version);
  fs.mkdirSync(u.store, { recursive: true });
  fs.writeFileSync(path.join(u.store, `Instalar Platify ${version}.exe`), exe);
  return u;
};

test("a lista de partes acompanha o conteúdo, e não a posição", () => {
  const [a, b] = [one, two].map((exe) => readMap(mapOf(exe), exe.length));
  const known = new Set(a.map((p) => p.id));
  const fresh = b.filter((p) => !known.has(p.id)).reduce((n, p) => n + p.length, 0);
  assert.ok(fresh >= 140_000 && fresh < 140_000 + 300_000, String(fresh));
  assert.equal(readMap(mapOf(one), one.length + 1), null);
  assert.equal(readMap(Buffer.alloc(16), 0), null);
});

test("quem já atualizou uma vez baixa só o que mudou", async (t) => {
  const state = { latest: "v0.11.0", releases: [{ tag: "v0.11.0", files: { [ASSET]: byParts("0.11.0", two) } }] };
  const { make, seen, steps } = await github(t, state);
  const u = updated(make, "0.10.0", one);
  await u.olhar();
  assert.deepEqual(seen, ["0.11.0"]);
  assert.equal(steps.at(-2), 100);
  assert.deepEqual(fs.readFileSync(u.ready.path), two);
  assert.ok(state.sent < 700_000, `baixou ${state.sent} de ${two.length}`);
  // O da versão em uso fica até a troca: outra versão pode sair antes disso.
  assert.deepEqual(fs.readdirSync(u.store).sort(), ["Instalar Platify 0.10.0.exe", "Instalar Platify 0.11.0.exe"]);
  // Depois de atualizar, só o da versão nova fica guardado.
  const after = make("0.11.0", { store: u.store });
  await after.olhar();
  assert.deepEqual(fs.readdirSync(after.store), ["Instalar Platify 0.11.0.exe"]);
});

test("sem o instalador anterior, baixa tudo em trechos, e guarda igual", async (t) => {
  const state = { latest: "v0.11.0", releases: [{ tag: "v0.11.0", files: { [ASSET]: byParts("0.11.0", two) } }] };
  const { make } = await github(t, state);
  const u = make("0.10.0");
  await u.olhar();
  assert.deepEqual(fs.readFileSync(u.ready.path), two);
});

test("por partes, a queda no meio não perde o que já chegou", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000_000 });
  // Quase tudo muda: há bastante para baixar.
  const other = Buffer.concat([crypto.randomBytes(9_000_000), still]);
  const state = { latest: "v0.11.0", drops: 0, releases: [{ tag: "v0.11.0", files: { [ASSET]: byParts("0.11.0", other) } }] };
  const { make, steps } = await github(t, state);
  const u = updated(make, "0.10.0", one);
  state.drops = 1;
  await u.olhar();
  assert.equal(steps.at(-1), "caiu");
  assert.ok(fs.existsSync(path.join(u.store, "Instalar Platify 0.11.0.exe.partes")));
  t.mock.timers.tick(31_000);
  state.sent = 0;
  await u.olhar();
  assert.deepEqual(fs.readFileSync(u.ready.path), other);
  assert.ok(state.sent < 9_100_000);
});

test("parte trocada no caminho ou instalador guardado estragado: baixa inteiro e confere a assinatura", async (t) => {
  const state = { latest: "v0.11.0", spoil: 0, releases: [{ tag: "v0.11.0", files: { [ASSET]: byParts("0.11.0", two) } }] };
  const { make } = await github(t, state);
  const u = updated(make, "0.10.0", one);
  const whole = u.piece.bind(u);
  let failed = "";
  u.piece = (...a) => {
    state.spoil = two.length;
    return whole(...a)
      .catch((error) => {
        failed = error.message;
        throw error;
      })
      .finally(() => (state.spoil = 0));
  };
  await u.olhar();
  assert.equal(failed, "Um trecho não é o que foi assinado");
  assert.deepEqual(fs.readFileSync(u.ready.path), two);
  assert.ok(!fs.existsSync(path.join(u.store, "Instalar Platify 0.11.0.exe.partes")));
  const again = updated(make, "0.10.0", crypto.randomBytes(500_000));
  await again.olhar();
  assert.deepEqual(fs.readFileSync(again.ready.path), two);
});

test("servidor sem leitura por trechos: segue o caminho inteiro", async (t) => {
  const state = { latest: "v0.11.0", releases: [{ tag: "v0.11.0", files: { [ASSET]: byParts("0.11.0", two) } }] };
  const { make } = await github(t, state);
  const u = updated(make, "0.10.0", one);
  const whole = u.piece.bind(u);
  u.piece = (...a) => {
    state.whole = true;
    return whole(...a);
  };
  await u.olhar();
  assert.deepEqual(fs.readFileSync(u.ready.path), two);
});

/** No Mac: o .zip fica inteiro, e o aviso com a lista de partes vai em um arquivo ao lado. */
const MAC = "Platin.ai.Mac.zip";
const macRelease = (version, zip) => {
  const map = mapOf(zip);
  return { [MAC]: zip, [`${MAC}.aviso`]: seal(Buffer.alloc(0), sign({ version, file: `Platin.ai Mac ${version}.zip`, sha256: sha(zip), size: zip.length, map: { size: map.length, sha256: sha(map) }, notes: [] }), map) };
};

test("no Mac, baixa a versão do Mac, e depois só o que mudou", async (t) => {
  const first = crypto.randomBytes(2_000_000);
  const second = Buffer.concat([first.subarray(0, 900_000), crypto.randomBytes(50_000), first.subarray(900_000)]);
  const state = { latest: "v1.1.0", releases: [{ tag: "v1.1.0", files: { ...macRelease("1.1.0", first), [ASSET]: release("1.1.0") } }] };
  const { make } = await github(t, state);
  const store = fs.mkdtempSync(path.join(os.tmpdir(), "mac-"));
  const old = make("1.0.0", { store, platform: "darwin" });
  await old.olhar();
  assert.equal(path.basename(old.ready.path), "Platin.ai Mac 1.1.0.zip");
  assert.ok(fs.readFileSync(old.ready.path).equals(first));
  state.latest = "v1.2.0";
  state.releases.unshift({ tag: "v1.2.0", files: macRelease("1.2.0", second) });
  state.sent = 0;
  const now = make("1.1.0", { store, platform: "darwin" });
  await now.olhar();
  assert.ok(fs.readFileSync(now.ready.path).equals(second));
  assert.ok(state.sent < 400_000, `baixou ${state.sent}`);
});

test("um sistema não aceita o arquivo do outro", async (t) => {
  const { make } = await github(t, { latest: "v1.1.0", releases: [{ tag: "v1.1.0", files: { [ASSET]: release("1.1.0") } }] });
  const u = make("1.0.0", { platform: "darwin" });
  await u.olhar();
  assert.equal(u.ready, null);
  assert.equal(readManifest(sign({ ...good, file: "Platin.ai Mac 0.10.0.zip" }), pub), null);
});

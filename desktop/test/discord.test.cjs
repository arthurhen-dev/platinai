const assert = require("node:assert/strict");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { OP, Presence, describe, pack, places } = require("../src/discord.cjs");

/** Um Discord de mentira: guarda o que recebeu e responde como o de verdade. */
async function discord(t, { place, refuse } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dc-"));
  const at = place ?? (process.platform === "win32" ? `\\\\?\\pipe\\platin-teste-${process.pid}-${Math.random()}` : path.join(dir, "discord-ipc-0"));
  const got = [];
  const open = new Set();
  const server = net.createServer((s) => {
    open.add(s);
    s.on("error", () => {});
    let rest = Buffer.alloc(0);
    s.on("data", (c) => {
      rest = Buffer.concat([rest, c]);
      while (rest.length >= 8 && rest.length >= 8 + rest.readInt32LE(4)) {
        const size = rest.readInt32LE(4);
        const op = rest.readInt32LE(0);
        const data = JSON.parse(rest.subarray(8, 8 + size));
        rest = rest.subarray(8 + size);
        got.push({ op, data });
        if (op !== OP.HANDSHAKE) continue;
        if (refuse) return void s.end(pack(OP.CLOSE, { code: 4000, message: "Invalid Client ID" }));
        // Em dois pedaços, como pode chegar de verdade.
        const ready = pack(OP.FRAME, { cmd: "DISPATCH", evt: "READY", data: {} });
        s.write(ready.subarray(0, 11));
        setTimeout(() => s.write(ready.subarray(11)), 5);
      }
    });
  });
  await new Promise((r) => server.listen(at, r));
  const close = () => {
    for (const s of open) s.destroy();
    return new Promise((r) => server.close(r));
  };
  t.after(close);
  return { at, got, open, close, sent: () => got.filter((m) => m.op === OP.FRAME).map((m) => m.data.args.activity ?? null) };
}
const until = async (check) => {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(check());
};
const make = (t, options) => {
  const p = new Presence({ clientId: "123", gap: 30, retry: 40, ...options });
  t.after(() => p.stop());
  return p;
};

test("mostra, troca e tira do perfil, sem repetir o que já está lá", async (t) => {
  const d = await discord(t);
  const p = make(t, { paths: ["/nao/existe", d.at] });
  p.set({ details: "A" });
  await until(() => d.sent().length === 1);
  assert.deepEqual(d.got[0], { op: OP.HANDSHAKE, data: { v: 1, client_id: "123" } });
  p.set({ details: "A" });
  // Trocas seguidas: só a última vai.
  p.set({ details: "B" });
  p.set({ details: "C" });
  await until(() => d.sent().length === 2);
  p.set(null);
  await until(() => d.sent().length === 3);
  assert.deepEqual(d.sent(), [{ details: "A" }, { details: "C" }, null]);
});

test("responde ao Discord e volta sozinho quando ele fecha e abre", async (t) => {
  const first = await discord(t);
  const p = make(t, { paths: [first.at] });
  p.set({ details: "A" });
  await until(() => first.sent().length === 1);
  for (const s of first.open) s.write(pack(OP.PING, { n: 1 }));
  await until(() => first.got.some((m) => m.op === OP.PONG && m.data.n === 1));
  await first.close();
  await until(() => !p.ready);
  const second = await discord(t, { place: first.at });
  await until(() => second.sent().length === 1);
  assert.deepEqual(second.sent(), [{ details: "A" }]);
});

test("recusado ou sem nada para mostrar, não insiste", async (t) => {
  const d = await discord(t, { refuse: true });
  const p = make(t, { paths: [d.at], retry: 60_000 });
  t.mock.method(console, "error", () => {});
  p.set({ details: "A" });
  await until(() => d.got.length === 1 && !p.socket);
  assert.equal(p.ready, false);
  const quiet = make(t, { paths: [d.at] });
  quiet.set(null);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(d.got.length, 1);
  assert.equal(quiet.socket, null);
});

test("sem número do app, a parte do Discord não faz nada", async (t) => {
  const d = await discord(t);
  make(t, { clientId: "", paths: [d.at] }).set({ details: "A" });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(d.got.length, 0);
});

const game = { name: "Subnautica", unlocked: 16, total: 17, image: "https://x/capa.jpg" };
const next = { name: "Lar, doce lar", image: "https://x/icone.jpg" };
const show = (extra, info = {}) => describe({ info: { game, chosen: false, next, ...info }, playing: true, pinned: false, since: 5, ...extra });

test("perfil: o jogo, as conquistas e a próxima só quando foi escolhida ou fixada", () => {
  assert.equal(show().details, "Subnautica");
  assert.equal(show().state, "16 de 17 conquistas");
  assert.equal(show().assets.large_image, "https://x/capa.jpg");
  for (const a of [show({ pinned: true }), show({}, { chosen: true })]) {
    assert.equal(a.details, "Subnautica (16 de 17 conquistas)");
    assert.equal(a.state, "Próxima: Lar, doce lar");
    assert.equal(a.assets.small_image, "https://x/icone.jpg");
    assert.equal(a.timestamps.start, 5);
  }
  const done = show({ pinned: true }, { game: { ...game, unlocked: 17 }, next: null });
  assert.equal(done.state, "Platinado: 17 de 17 conquistas");
  assert.equal("state" in show({}, { game: { ...game, unlocked: 0, total: 0 }, next: null }), false);
});

test("perfil: fora de um jogo, jogo fora da biblioteca e textos nos limites do Discord", () => {
  assert.equal(describe({ info: { platinums: 1 }, playing: false, since: 1 }).state, "1 jogo platinado");
  assert.equal("state" in describe({ info: { platinums: 0 }, playing: false, since: 1 }), false);
  assert.equal(show({}, { game: null }), null);
  const long = show({ pinned: true }, { next: { name: "x".repeat(300), image: "javascript:1" } });
  assert.equal(long.state.length, 128);
  assert.notEqual(long.assets.small_image, "javascript:1");
  assert.ok(show({}, { game: { ...game, name: "0" } }).details.length >= 2);
});

test("procura o Discord onde cada sistema o abre", () => {
  assert.equal(places("win32")[0], "\\\\?\\pipe\\discord-ipc-0");
  assert.ok(places("darwin", { TMPDIR: "/var/x" }).includes("/var/x/discord-ipc-3"));
});

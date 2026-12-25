const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseBinaryVdf } = require("../src/vdf.cjs");
const { readSchema, readUnlocked, UnlockWatcher } = require("../src/unlocks.cjs");

/** Escreve no formato documentado: tipo, chave com zero no fim, valor; 0x08 fecha o nível. */
function encode(value) {
  const parts = [];
  for (const [k, v] of Object.entries(value)) {
    const key = Buffer.from(`${k}\0`);
    if (typeof v === "object") parts.push(Buffer.from([0]), key, encode(v));
    else if (typeof v === "string") parts.push(Buffer.from([1]), key, Buffer.from(`${v}\0`));
    else {
      const n = Buffer.alloc(4);
      n.writeInt32LE(v | 0);
      parts.push(Buffer.from([2]), key, n);
    }
  }
  return Buffer.concat([...parts, Buffer.from([8])]);
}
const file = (root) => Buffer.concat([encode(root)]);

const schema = file({
  367520: {
    gamename: "Jogo",
    stats: {
      1: {
        type: "4",
        id: "1",
        bits: {
          0: { name: "ACH_A", bit: 0, display: { name: { english: "First", brazilian: "Primeira" }, desc: { english: "Do it", token: "X" }, hidden: "0", icon: "abc123.jpg" } },
          31: { name: "ACH_Z", bit: 31, display: { name: "Última", desc: "", icon: "../../fora.jpg" } },
        },
      },
      2: { type: "1", name: "mortes" },
    },
  },
});
const stats = (data, times) => file({ cache: { crc: 1, 1: { data, AchievementTimes: times }, 2: { data: 7 } } });

test("lê nomes em português, com inglês de reserva, e recusa ícone com caminho", () => {
  const s = readSchema(schema);
  assert.deepEqual(s.get("1/0"), { apiName: "ACH_A", name: "Primeira", description: "Do it", hidden: false, icon: "abc123.jpg", iconGray: null });
  assert.equal(s.get("1/31").name, "Última");
  assert.equal(s.get("1/31").icon, null);
  assert.equal(s.size, 2);
});

test("lê os bits, inclusive o último, e ignora contadores", () => {
  const u = readUnlocked(stats(0x80000001 | 0, { 0: 1_700_000_000, 31: 1_700_000_100 }));
  assert.deepEqual([...u], [["1/0", 1_700_000_000], ["1/31", 1_700_000_100]]);
});

test("arquivo cortado, tipo estranho ou fundo demais viram erro", () => {
  assert.throws(() => parseBinaryVdf(schema.subarray(0, schema.length - 20)));
  assert.throws(() => parseBinaryVdf(Buffer.from([0x63, 0x61, 0])));
  assert.throws(() => parseBinaryVdf(Buffer.concat(Array(40).fill(Buffer.from([0, 0x61, 0])))));
});

const wait = async (ok) => {
  for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 20));
  assert.ok(ok(), "não chegou a tempo");
};

test("avisa só do que é novo, uma vez, e sobrevive a um arquivo pela metade", async () => {
  const steamDir = fs.mkdtempSync(path.join(os.tmpdir(), "steam-"));
  const dir = path.join(steamDir, "appcache/stats");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "UserGameStatsSchema_367520.bin"), schema);
  const user = path.join(dir, "UserGameStats_55_367520.bin");
  const now = Math.floor(Date.now() / 1000);
  fs.writeFileSync(user, stats(1, { 0: now - 90_000 }));
  const seen = [];
  const w = new UnlockWatcher({ onUnlock: (u) => seen.push(u), every: 20 });
  await w.start({ steamDir, accountId: 55, appId: 367520 });
  const next = stats(0x80000001 | 0, { 0: now - 90_000, 31: now });
  fs.writeFileSync(user, next.subarray(0, 30));
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(seen.length, 0);
  fs.writeFileSync(user, next);
  await wait(() => seen.length === 1);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(seen.length, 1);
  assert.equal(seen[0].apiName, "ACH_Z");
  assert.ok(Math.abs(seen[0].at - Date.now()) < 2000);
  w.stop();
});

test("primeira conquista de um jogo que ainda não tinha arquivo, sem saber a conta", async () => {
  const steamDir = fs.mkdtempSync(path.join(os.tmpdir(), "steam-"));
  const dir = path.join(steamDir, "appcache/stats");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "UserGameStatsSchema_367520.bin"), schema);
  const seen = [];
  const w = new UnlockWatcher({ onUnlock: (u) => seen.push(u), every: 20 });
  await w.start({ steamDir, accountId: null, appId: 367520 });
  const now = Math.floor(Date.now() / 1000);
  fs.writeFileSync(path.join(dir, "UserGameStats_77_367520.bin"), stats(0x80000001 | 0, { 0: now, 31: now - 900_000 }));
  await wait(() => seen.length === 1);
  assert.equal(seen[0].name, "Primeira");
  assert.match(seen[0].iconUrl, /^https:\/\/cdn\.cloudflare\.steamstatic\.com\/.+\/367520\/abc123\.jpg$/);
  w.stop();
});

test("sem saber qual jogo está aberto, a ronda por todos avisa, uma vez só, mesmo com o relógio do PC errado", async () => {
  const steamDir = fs.mkdtempSync(path.join(os.tmpdir(), "steam-"));
  const dir = path.join(steamDir, "appcache/stats");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "UserGameStatsSchema_367520.bin"), schema);
  const user = path.join(dir, "UserGameStats_55_367520.bin");
  const now = Math.floor(Date.now() / 1000);
  fs.writeFileSync(user, stats(0, {}));
  const seen = [];
  const w = new UnlockWatcher({ onUnlock: (u) => seen.push(u), every: 20, sweep: 20 });
  await w.startAll({ steamDir });
  await w.start({ steamDir, accountId: 55, appId: 367520 });
  assert.equal(seen.length, 0);
  // O PC está quatro minutos adiantado em relação à Steam.
  fs.writeFileSync(user, stats(1, { 0: now - 240 }));
  await wait(() => seen.length === 1);
  // O jogo fechou, e só então a Steam gravou a outra.
  w.stop();
  fs.writeFileSync(user, stats(0x80000001 | 0, { 0: now - 240, 31: now }));
  await wait(() => seen.length === 2);
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(seen.map((u) => u.apiName), ["ACH_A", "ACH_Z"]);
  w.stopAll();
});

test("a ronda não avisa o que veio de outro PC", async () => {
  const steamDir = fs.mkdtempSync(path.join(os.tmpdir(), "steam-"));
  const dir = path.join(steamDir, "appcache/stats");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "UserGameStatsSchema_367520.bin"), schema);
  const seen = [];
  const w = new UnlockWatcher({ onUnlock: (u) => seen.push(u), sweep: 20 });
  await w.startAll({ steamDir });
  const now = Math.floor(Date.now() / 1000);
  fs.writeFileSync(path.join(dir, "UserGameStats_55_367520.bin"), stats(0x80000001 | 0, { 0: now - 90_000, 31: now - 5 }));
  await wait(() => seen.length === 1);
  assert.equal(seen[0].apiName, "ACH_Z");
  w.stopAll();
});

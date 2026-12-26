const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseReg, parseRegistryVdf } = require("../src/steam.cjs");
const c = require("../src/config.cjs");

test("lê o jogo aberto no registro do Windows", () => {
  const out = (v) => `\r\nHKEY_CURRENT_USER\\Software\\Valve\\Steam\r\n    RunningAppID    REG_DWORD    ${v}\r\n\r\n`;
  assert.equal(parseReg(out("0x5f4c8"), "RunningAppID"), 390344);
  assert.equal(parseReg(out("0x0"), "RunningAppID"), null);
  assert.equal(parseReg("ERROR: não encontrado", "RunningAppID"), null);
  assert.equal(parseReg("\r\nHKEY\r\n    SteamPath    REG_SZ    c:/program files (x86)/steam\r\n", "SteamPath"), "c:/program files (x86)/steam");
});

test("lê o jogo aberto no registry.vdf", () => {
  assert.equal(parseRegistryVdf('"Steam"\n{\n"RunningAppID"\t\t"730"\n}'), 730);
  assert.equal(parseRegistryVdf('"RunningAppID"\t\t"0"'), null);
});

test("só aceita HTTP na rede local", () => {
  assert.equal(c.cleanUrl("http://localhost:3000/overlay"), "http://localhost:3000");
  assert.equal(c.cleanUrl("http://192.168.0.10:3000"), "http://192.168.0.10:3000");
  assert.equal(c.cleanUrl("https://platify.app/"), "https://platify.app");
  assert.equal(c.cleanUrl("http://platify.app"), null);
  assert.equal(c.cleanUrl("http://192.168.0.10.evil.com"), null);
  assert.equal(c.cleanUrl("file:///etc/passwd"), null);
  assert.equal(c.cleanUrl("https://user:pw@site.com"), null);
});

test("recusa atalhos que bloqueariam a digitação", () => {
  for (const ok of ["Shift+F1", "F8", "Control+Alt+P", "Alt+num5"]) assert.ok(c.validShortcut(ok), ok);
  for (const bad of ["P", "Space", "Shift", "Shift+", "", null, "Control+Foo"]) assert.ok(!c.validShortcut(bad), String(bad));
});

test("conquista fixada: lugar e tamanho sempre dentro do limite", () => {
  // Quem vem da 1.6 tinha um canto só para os dois.
  const old = c.normalize({ corner: "bottom-left" });
  assert.equal(old.cardCorner, "bottom-left");
  assert.equal(old.cardSpot, null);
  assert.equal(old.cardSize, 1);
  const next = c.normalize({ cardSpot: { x: 0.25, y: 3 }, cardSize: 9 }, old);
  assert.deepEqual(next.cardSpot, { x: 0.25, y: 1 });
  assert.equal(next.cardSize, 1.8);
  // Mudar outra coisa não perde o lugar; escolher um canto, sim.
  assert.deepEqual(c.normalize({ corner: "top-left" }, next).cardSpot, { x: 0.25, y: 1 });
  assert.equal(c.normalize({ corner: "top-left" }, next).cardCorner, "bottom-left");
  assert.equal(c.normalize({ cardCorner: "top-left", cardSpot: null }, next).cardSpot, null);
  assert.equal(c.normalize({ cardSpot: { x: "a", y: 1 } }, next).cardSpot, null);
});

test("configuração corrompida volta ao padrão e salva de forma íntegra", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "platify-"));
  fs.writeFileSync(path.join(dir, "config.json"), "{quebrado");
  assert.deepEqual(c.load(dir), c.DEFAULTS);
  const next = c.normalize({ cardOpacity: 0.3, toastDelay: 99, corner: "meio", shortcuts: { toggle: "F9", pin: "x" } });
  assert.equal(next.cardOpacity, 0.8);
  assert.equal(next.toastDelay, 15);
  assert.equal(next.corner, "top-right");
  assert.equal(next.shortcuts.pin, "Shift+F2");
  c.save(dir, next);
  assert.deepEqual(c.load(dir), next);
});

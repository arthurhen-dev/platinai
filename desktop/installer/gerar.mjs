// Gera o instalador do Windows (precisa do makensis, o NSIS) ou, com --mac e em um Mac, o Platin.ai.Mac.zip.
//   npm run instalador                          servidor dentro do programa, só neste PC
//   npm run instalador -- https://endereco      programa ligado a um servidor publicado
//
// Para a release do GitHub basta o Instalar.Platify.exe: o aviso de versão nova vai assinado no fim do próprio arquivo.
// O programa só procura atualização no GitHub, inclusive no PC de quem o desenvolve.
// O aviso é assinado com a chave particular em PLATIFY_CHAVE (padrão: platify-chave/atualizacao.pem, ao lado do projeto).
// O que mudou em cada versão fica em desktop/novidades.json.
//   --pasta                                     para antes do instalador, só com a pasta do programa
//   --assinar                                   só assina o instalador que já está em desktop/dist, sem montar nada
//   --linux                                     pasta para Linux, usada nos testes
//   --mac                                       app para Mac, Apple e Intel no mesmo arquivo. Também vale com --assinar
import { execFileSync } from "node:child_process";
import { createHash, sign } from "node:crypto";
import { cpSync, existsSync, lutimesSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const { cleanUrl } = createRequire(import.meta.url)("../src/config.cjs");
const { KINDS, readSeal, seal } = createRequire(import.meta.url)("../src/updater.cjs");
const { mapOf } = createRequire(import.meta.url)("../src/partes.cjs");
const args = process.argv.slice(2);
const address = args.find((a) => !a.startsWith("--"));
const server = address ? cleanUrl(address) : "interno";
if (!server) {
  console.error("Endereço inválido. Exemplo: npm run instalador -- https://platify.exemplo.com");
  process.exit(1);
}
const root = path.resolve(import.meta.dirname, "..");
const site = path.resolve(root, "..");
const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const linux = args.includes("--linux");
const mac = args.includes("--mac");
const kind = mac ? KINDS.darwin : KINDS.win32;
const app = path.join(root, "dist", mac ? "mac-universal/Platin.ai.app" : linux ? "linux-unpacked" : "win-unpacked");
const resources = path.join(app, mac ? "Contents/Resources" : "resources");
const file = kind.name(version);
const out = path.join(root, "dist", file);
const signingKey = process.env.PLATIFY_CHAVE ?? path.resolve(site, "..", "platify-chave", "atualizacao.pem");
const run = (file, list, cwd = root, env = {}) =>
  execFileSync(file, list, { cwd, stdio: "inherit", env: { ...process.env, ...env }, shell: process.platform === "win32" && file === "npx" });

/** Põe o aviso assinado no fim do instalador. */
function signInstaller() {
  const notes = JSON.parse(readFileSync(path.join(root, "novidades.json"), "utf8"))[version] ?? [];
  const sha256 = (b) => createHash("sha256").update(b).digest("hex");
  const signed = (m) => {
    const dados = JSON.stringify(m);
    return JSON.stringify({ dados, assinatura: sign(null, Buffer.from(dados), readFileSync(signingKey, "utf8")).toString("base64") }, null, 2);
  };
  const exe = readFileSync(out);
  // Com a lista de partes, quem já tem a versão anterior baixa só o que mudou.
  const map = mapOf(exe);
  // No Mac o aviso vai em um arquivo ao lado, só com a lista de partes e o texto assinado.
  const whole = seal(mac ? Buffer.alloc(0) : exe, signed({ version, file, sha256: sha256(exe), size: exe.length, map: { size: map.length, sha256: sha256(map) }, notes }), map);
  // Com outra chave, os programas já instalados recusariam a versão nova sem avisar ninguém.
  if (readSeal(whole, undefined, kind)?.version !== version) throw new Error("Esta chave não é a que os programas instalados aceitam");
  const asset = path.join(root, "dist", kind.asset);
  if (mac) {
    writeFileSync(asset, exe);
    writeFileSync(asset + kind.beside, whole);
  } else {
    writeFileSync(out, whole);
    writeFileSync(asset, whole);
  }
  console.log("Atualização assinada");
}

if (args.includes("--assinar")) {
  if (!mac && readSeal(readFileSync(out))) throw new Error(`${file} já está assinado`);
  signInstaller();
  process.exit(0);
}

mkdirSync(path.join(root, "dist"), { recursive: true });
rmSync(app, { recursive: true, force: true });
if (mac && process.platform !== "darwin") throw new Error("O app para Mac só pode ser montado em um Mac");
run("npx", ["electron-builder", ...(mac ? ["--mac", "dir", "--universal"] : [linux ? "--linux" : "--win", "dir"]), `-c.extraMetadata.platifyServer=${server}`]);

if (server === "interno") {
  run("npx", ["next", "build"], site, { STANDALONE: "on", NEXT_TELEMETRY_DISABLED: "1" });
  const to = path.join(resources, "server");
  const from = path.join(site, ".next", "standalone");
  // Só o que o servidor usa: nada de .env, fontes ou testes.
  for (const f of ["server.js", "package.json", "node_modules", ".next"]) cpSync(path.join(from, f), path.join(to, f), { recursive: true, dereference: true });
  // O sharp é específico de cada sistema e só serve ao next/image, que não é usado.
  for (const f of ["@img", "sharp"]) rmSync(path.join(to, "node_modules", f), { recursive: true, force: true });
  cpSync(path.join(site, ".next", "static"), path.join(to, ".next", "static"), { recursive: true });
  cpSync(path.join(site, "public"), path.join(to, "public"), { recursive: true });
  cpSync(path.join(site, "supabase", "migrations"), path.join(to, "supabase", "migrations"), { recursive: true });
  // Tradutor de conquistas: motor Bergamot e modelo inglês-português do Firefox. As assinaturas são as que a Mozilla publica.
  const translator = path.join(to, "tradutor");
  mkdirSync(translator, { recursive: true });
  cpSync(path.join(root, "tradutor", "worker.cjs"), path.join(translator, "worker.cjs"));
  const [model, engine] = ["@langle/mt-en-pt", "@anylang/bergamot-wasm"].map((name) => path.join(root, "node_modules", name));
  cpSync(path.join(engine, "build", "bergamot-translator-worker.cjs"), path.join(translator, "motor.cjs"));
  cpSync(path.join(engine, "build", "bergamot-translator-worker.wasm"), path.join(translator, "motor.wasm"));
  cpSync(path.join(model, "LICENSE"), path.join(translator, "LICENCA-MPL-2.0.txt"));
  for (const [name, pieces, wanted] of [
    ["modelo.bin", [1, 2, 3, 4].map((n) => `model.enpt.intgemm.alphas.bin.${n}`), "07892fd2544ee79dcb643615d8f2debb9793fae16842e87c328e27a3dd26a770"],
    ["lexico.bin", ["lex.50.50.enpt.s2t.bin"], "ccb4c31c9e1899d77a200e71a86958e6ef6c8649627d0bbf3f873b57d9f236bd"],
    ["vocabulario.spm", ["vocab.enpt.spm"], "d9f46182823d5bbc84201252b2dfcac28f63e561f0ec827ed858f241864c9def"],
  ]) {
    const bytes = Buffer.concat(pieces.map((p) => readFileSync(path.join(model, p))));
    if (createHash("sha256").update(bytes).digest("hex") !== wanted) throw new Error(`${name} não é o arquivo da Mozilla`);
    writeFileSync(path.join(translator, name), bytes);
  }
  // Extensões do banco que o app não usa.
  const database = path.join(to, "node_modules", "@electric-sql", "pglite", "dist");
  for (const f of readdirSync(database)) if (f.endsWith(".tar.gz") || ["contrib", "live", "node-postgres"].includes(f)) rmSync(path.join(database, f), { recursive: true });
  // O Next liga pacotes externos por atalhos de pasta. No instalador eles viram uma ponte de verdade:
  // um atalho apontaria para a máquina que gerou o programa.
  const links = readdirSync(path.join(to, ".next"), { recursive: true, withFileTypes: true }).filter((e) => e.isSymbolicLink());
  for (const link of links) {
    const at = path.join(link.parentPath, link.name);
    const name = path.relative(path.join(to, ".next", "node_modules"), at).split(path.sep).join("/").replace(/-[0-9a-f]{16}$/, "");
    if (!existsSync(path.join(to, "node_modules", name, "package.json"))) throw new Error(`Atalho sem pacote: ${at}`);
    rmSync(at);
    mkdirSync(at);
    writeFileSync(path.join(at, "package.json"), JSON.stringify({ name: path.basename(at), type: "module", exports: "./index.js" }));
    writeFileSync(path.join(at, "index.js"), `export * from ${JSON.stringify(name)};\n`);
  }
  const left = readdirSync(to, { recursive: true, withFileTypes: true }).filter((e) => e.isSymbolicLink());
  if (left.length) throw new Error(`Sobrou atalho no pacote: ${path.join(left[0].parentPath, left[0].name)}`);
  for (const f of [".env", ".env.local", ".env.production"]) if (existsSync(path.join(to, f))) throw new Error(`${f} não pode ir no programa`);
}

if (mac) {
  // Datas iguais em toda montagem: só o que mudou de verdade entra na próxima atualização.
  const day = new Date("2026-01-01T12:00:00Z");
  for (const e of readdirSync(app, { recursive: true, withFileTypes: true })) lutimesSync(path.join(e.parentPath, e.name), day, day);
  // Assinatura sem conta da Apple: os processadores Apple não abrem um programa sem nenhuma.
  run("codesign", ["--force", "--deep", "--sign", "-", app]);
  run("codesign", ["--verify", "--deep", "--strict", app]);
  if (!args.includes("--pasta")) {
    rmSync(out, { force: true });
    run("ditto", ["-c", "-k", "--norsrc", "--noextattr", "--noqtn", "--keepParent", app, out]);
    console.log(`Pronto: ${out}`);
    if (existsSync(signingKey)) signInstaller();
  }
} else if (!linux && !args.includes("--pasta")) {
  run("makensis", ["-V2", "-INPUTCHARSET", "UTF8", `-DVERSION=${version}`, `-DAPP=${app}`, `-DOUT=${out}`, path.join(root, "installer", "platify.nsi")]);
  console.log(`Pronto: ${out}`);
  if (existsSync(signingKey)) signInstaller();
  else console.warn(`Sem a chave ${signingKey}: esta versão não chega como atualização, só instalando na mão.`);
}
console.log(`Servidor: ${server}`);

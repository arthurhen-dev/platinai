import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

/** Neste modo há uma pessoa só: a dona do PC. */
export const LOCAL_USER = "00000000-0000-4000-8000-000000000001";

/**
 * O que o Supabase traria pronto e as migrações esperam encontrar: os papéis, a tabela de contas e auth.uid().
 * O banco é um arquivo na pasta do programa; ninguém mais se conecta a ele.
 */
const BASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql immutable as $$ select '${LOCAL_USER}'::uuid $$;
  create schema local;
  create table local.migrations (name text primary key, at timestamptz not null default now());
`;

async function open(dir: string): Promise<PGlite> {
  const db = await PGlite.create(path.join(dir, "banco"));
  const { rows } = await db.query<{ ok: boolean }>("select to_regclass('local.migrations') is not null as ok");
  if (!rows[0].ok) await db.exec(`begin; ${BASE} commit;`);
  const done = new Set((await db.query<{ name: string }>("select name from local.migrations")).rows.map((r) => r.name));
  const folder = path.join(process.cwd(), "supabase", "migrations");
  for (const name of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    const sql = await readFile(path.join(folder, name), "utf8");
    // Ou a migração entra inteira, ou nada dela entra.
    await db.exec(`begin; ${sql}\n; insert into local.migrations (name) values ('${name}'); commit;`).catch(async (error) => {
      await db.exec("rollback").catch(() => {});
      throw error;
    });
  }
  await db.query("insert into auth.users (id) values ($1) on conflict do nothing", [LOCAL_USER]);
  await db.query("insert into public.profiles (id) values ($1) on conflict do nothing", [LOCAL_USER]);
  return db;
}

// O Next pode carregar este arquivo mais de uma vez; o banco só pode ser aberto uma.
const shared = globalThis as unknown as { platinDb?: Promise<PGlite> };
export function localDb(dir: string): Promise<PGlite> {
  shared.platinDb ??= open(dir).catch((error) => {
    shared.platinDb = undefined;
    throw error;
  });
  return shared.platinDb;
}

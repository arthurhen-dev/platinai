import "server-only";
import type { PGlite } from "@electric-sql/pglite";
import { localDb } from "./db";

/**
 * Responde às consultas do supabase-js com o banco deste PC, no mesmo formato do PostgREST.
 * Só cobre o que o app usa. Nomes vêm sempre da estrutura do banco e valores vão sempre como parâmetro.
 */

interface Relation {
  columns: Map<string, string>;
  primary: string[];
  /** Tabela apontada → pares [coluna daqui, coluna de lá]. */
  parents: Map<string, [string, string][]>;
}
type Schema = Map<string, Relation>;
let schema: Promise<Schema> | null = null;

async function readSchema(db: PGlite): Promise<Schema> {
  const out: Schema = new Map();
  const cols = await db.query<{ t: string; c: string; ty: string }>(
    `select c.relname t, a.attname c, format_type(a.atttypid, a.atttypmod) ty from pg_attribute a join pg_class c on c.oid = a.attrelid
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v') and a.attnum > 0 and not a.attisdropped order by a.attnum`,
  );
  for (const { t, c, ty } of cols.rows) {
    if (!out.has(t)) out.set(t, { columns: new Map(), primary: [], parents: new Map() });
    out.get(t)!.columns.set(c, ty);
  }
  const keys = await db.query<{ t: string; kind: string; parent: string | null; mine: string[]; theirs: string[] | null }>(
    `select c.relname t, k.contype kind, p.relname parent,
       array(select a.attname::text from unnest(k.conkey) with ordinality u(n, i) join pg_attribute a on a.attrelid = k.conrelid and a.attnum = u.n order by i) mine,
       array(select a.attname::text from unnest(k.confkey) with ordinality u(n, i) join pg_attribute a on a.attrelid = k.confrelid and a.attnum = u.n order by i) theirs
     from pg_constraint k join pg_class c on c.oid = k.conrelid left join pg_class p on p.oid = k.confrelid
     where k.contype in ('p', 'f') and c.relnamespace = 'public'::regnamespace`,
  );
  for (const k of keys.rows) {
    const rel = out.get(k.t);
    if (!rel) continue;
    if (k.kind === "p") rel.primary = k.mine;
    else if (k.parent) rel.parents.set(k.parent, k.mine.map((m, i) => [m, k.theirs![i]]));
  }
  return out;
}

const q = (name: string) => `"${name.replace(/"/g, '""')}"`;

class Refused extends Error {}

/** Separa por vírgula sem entrar em parênteses, chaves ou aspas. */
function split(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quoted = false;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\" && quoted) i++;
    else if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "(" || ch === "{")) depth++;
    else if (!quoted && (ch === ")" || ch === "}")) depth--;
    else if (!quoted && ch === "," && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}
const unquote = (v: string) => (/^"[\s\S]*"$/.test(v) ? v.slice(1, -1).replace(/\\([\s\S])/g, "$1") : v);

class Query {
  params: unknown[] = [];
  constructor(
    private schema: Schema,
    readonly table: string,
  ) {
    if (!schema.has(table)) throw new Refused(`Tabela desconhecida: ${table}`);
  }
  get rel() {
    return this.schema.get(this.table)!;
  }
  bind(value: unknown) {
    this.params.push(value);
    return `$${this.params.length}`;
  }
  column(name: string, rel = this.rel) {
    if (!rel.columns.has(name)) throw new Refused(`Coluna desconhecida: ${name}`);
    return q(name);
  }

  /** "a, b, games(name)" vira a lista de colunas; o que está entre parênteses vem da tabela apontada. */
  fields(select: string, table = this.table, alias = "t"): string {
    const rel = this.schema.get(table)!;
    return split(select)
      .map((f) => {
        const embed = /^([a-z_]+)\(([\s\S]*)\)$/.exec(f);
        if (!embed) return f === "*" ? `${alias}.*` : `${alias}.${this.column(f, rel)}`;
        const link = rel.parents.get(embed[1]);
        if (!link) throw new Refused(`Sem ligação entre ${table} e ${embed[1]}`);
        const inner = `${alias}x`;
        const on = link.map(([mine, theirs]) => `${inner}.${q(theirs)} = ${alias}.${q(mine)}`).join(" and ");
        return `(select row_to_json(e) from (select ${this.fields(embed[2], embed[1], inner)} from public.${q(embed[1])} ${inner} where ${on}) e) as ${q(embed[1])}`;
      })
      .join(", ");
  }

  condition(name: string, raw: string): string {
    const col = `t.${this.column(name)}`;
    const type = this.rel.columns.get(name)!;
    let rest = raw;
    let not = "";
    if (rest.startsWith("not.")) {
      not = "not ";
      rest = rest.slice(4);
    }
    const dot = rest.indexOf(".");
    const op = rest.slice(0, dot);
    const value = rest.slice(dot + 1);
    const simple = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" }[op];
    if (simple) return `${not}${col} ${simple} ${this.bind(value)}::text::${type}`;
    if (op === "is" && ["null", "true", "false"].includes(value)) return `${not}${col} is ${value}`;
    if (op === "in") {
      const list = split(value.slice(1, -1)).map(unquote);
      return list.length ? `${not}${col} in (${list.map((v) => `${this.bind(v)}::text::${type}`).join(", ")})` : not ? "true" : "false";
    }
    throw new Refused(`Filtro desconhecido: ${raw}`);
  }

  where(query: URLSearchParams): string {
    const parts: string[] = [];
    for (const [k, v] of query) {
      if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(k)) continue;
      if (k === "or") {
        const options = split(v.slice(1, -1)).map((o) => {
          const dot = o.indexOf(".");
          return this.condition(o.slice(0, dot), o.slice(dot + 1));
        });
        parts.push(`(${options.join(" or ")})`);
      } else parts.push(this.condition(k, v));
    }
    return parts.length ? ` where ${parts.join(" and ")}` : "";
  }

  order(value: string | null): string {
    if (!value) return "";
    const by = value.split(",").map((o) => {
      const [name, ...flags] = o.split(".");
      const nulls = flags.includes("nullsfirst") ? " nulls first" : flags.includes("nullslast") ? " nulls last" : "";
      return `t.${this.column(name)}${flags.includes("desc") ? " desc" : ""}${nulls}`;
    });
    return ` order by ${by.join(", ")}`;
  }
}

const reply = (status: number, body: string | null, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { "content-type": "application/json", ...headers } });

export const localFetch =
  (dir: string): typeof fetch =>
  async (input, init) => {
    const request = new Request(input, init);
    try {
      const db = await localDb(dir);
      const known = await (schema ??= readSchema(db));
      return await answer(db, known, request);
    } catch (error) {
      const e = error as { message?: string; code?: string; detail?: string };
      return reply(error instanceof Refused || e.code ? 400 : 500, JSON.stringify({ message: e.message ?? "Falha no banco", code: e.code ?? null, details: e.detail ?? null, hint: null }));
    }
  };

async function answer(db: PGlite, known: Schema, request: Request): Promise<Response> {
  const url = new URL(request.url);
  const target = url.pathname.replace(/^\/rest\/v1\//, "");
  const prefer = request.headers.get("prefer") ?? "";
  const single = (request.headers.get("accept") ?? "").includes("vnd.pgrst.object");
  const send = (rows: unknown[], status = 200, headers = {}) => {
    if (!single) return reply(status, JSON.stringify(rows), headers);
    if (rows.length !== 1) return reply(406, JSON.stringify({ code: "PGRST116", message: "Era esperada uma linha", details: `The result contains ${rows.length} rows`, hint: null }));
    return reply(status, JSON.stringify(rows[0]), headers);
  };

  if (target.startsWith("rpc/")) return call(db, target.slice(4), await request.json().catch(() => ({})));

  const query = new Query(known, target);
  const p = url.searchParams;
  const table = `public.${q(target)}`;
  // O próprio Postgres escreve o JSON, para números e datas saírem iguais aos do Supabase.
  const json = async (sql: string) => {
    const { rows } = await db.query<{ r: unknown[] }>(`with r as (${sql}) select coalesce(json_agg(r), '[]') r from r`, query.params);
    return rows[0].r;
  };

  if (request.method === "GET" || request.method === "HEAD") {
    const fields = query.fields(p.get("select") ?? "*");
    const where = query.where(p);
    const headers: Record<string, string> = {};
    if (prefer.includes("count=exact")) {
      const { rows } = await db.query<{ n: number }>(`select count(*)::int n from ${table} t${where}`, query.params);
      headers["content-range"] = `*/${rows[0].n}`;
    }
    if (request.method === "HEAD") return reply(200, null, headers);
    const page = ["limit", "offset"].map((k) => (/^\d+$/.test(p.get(k) ?? "") ? ` ${k} ${p.get(k)}` : "")).join("");
    return send(await json(`select ${fields} from ${table} t${where}${query.order(p.get("order"))}${page}`), 200, headers);
  }

  const wants = prefer.includes("return=representation");
  const returning = ` returning ${wants ? "*" : "1"}`;
  // Devolve só o que foi pedido, já com as ligações.
  const finish = async (change: string, status: number) => {
    if (!wants) {
      await db.query(change, query.params);
      return reply(status === 201 ? 201 : 204, null);
    }
    const { rows } = await db.query<{ r: unknown[] }>(
      `with t as (${change}), r as (select ${query.fields(p.get("select") ?? "*")} from t) select coalesce(json_agg(r), '[]') r from r`,
      query.params,
    );
    return send(rows[0].r, status);
  };

  if (request.method === "DELETE") {
    const where = query.where(p);
    if (!where) throw new Refused("Apagar exige um filtro");
    return finish(`delete from ${table} t${where}${returning.replace("*", "t.*")}`, 200);
  }

  const body: unknown = await request.json();
  if (request.method === "PATCH") {
    const names = Object.keys(body as object).map((k) => query.column(k));
    const data = query.bind(JSON.stringify(body));
    const where = query.where(p);
    if (!where) throw new Refused("Alterar exige um filtro");
    return finish(`update ${table} t set ${names.map((n) => `${n} = n.${n}`).join(", ")} from json_populate_record(null::${table}, ${data}::text::json) n${where}${returning.replace("*", "t.*")}`, 200);
  }
  if (request.method === "POST") {
    const list = Array.isArray(body) ? body : [body];
    if (list.length === 0) return send([], 201);
    const names = [...new Set(list.flatMap((r) => Object.keys(r as object)))].map((k) => query.column(k));
    const data = query.bind(JSON.stringify(list));
    const target_ = (p.get("on_conflict")?.split(",") ?? query.rel.primary).map((k) => query.column(k)).join(", ");
    const conflict = prefer.includes("resolution=ignore-duplicates")
      ? ` on conflict (${target_}) do nothing`
      : prefer.includes("resolution=merge-duplicates")
        ? ` on conflict (${target_}) do update set ${names.map((n) => `${n} = excluded.${n}`).join(", ")}`
        : "";
    return finish(`insert into ${table} (${names.join(", ")}) select ${names.join(", ")} from json_populate_recordset(null::${table}, ${data}::text::json)${conflict}${returning}`, 201);
  }
  throw new Refused(`Método desconhecido: ${request.method}`);
}

const functions = new Map<string, { args: Map<string, string>; set: boolean; row: boolean }>();

async function call(db: PGlite, name: string, args: Record<string, unknown>): Promise<Response> {
  let fn = functions.get(name);
  if (!fn) {
    const { rows } = await db.query<{ names: string[] | null; types: string[]; set: boolean; row: boolean }>(
      `select p.proargnames[1:p.pronargs] names, array(select format_type(t, null) from unnest(p.proargtypes) t) types, p.proretset "set", p.prorettype = 'record'::regtype "row"
       from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`,
      [name],
    );
    if (rows.length !== 1) throw new Refused(`Função desconhecida: ${name}`);
    fn = { args: new Map(rows[0].types.map((t, i) => [rows[0].names![i], t])), set: rows[0].set, row: rows[0].row };
    functions.set(name, fn);
  }
  const { args: types } = fn;
  const params: unknown[] = [];
  const list = Object.entries(args).map(([k, v]) => {
    const type = types.get(k);
    if (!type) throw new Refused(`Argumento desconhecido: ${k}`);
    params.push(v === null || v === undefined ? null : typeof v === "object" ? JSON.stringify(v) : String(v));
    return `${q(k)} => $${params.length}::text::${type}`;
  });
  const { rows } = await db.query<{ r: unknown }>(
    fn.set || fn.row
      ? `select coalesce(json_agg(f), '[]') r from public.${q(name)}(${list.join(", ")}) f`
      : `select to_json(public.${q(name)}(${list.join(", ")})) r`,
    params,
  );
  return reply(200, JSON.stringify(rows[0].r ?? null));
}

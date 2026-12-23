const TZ = "America/Sao_Paulo";
const int = new Intl.NumberFormat("pt-BR");
export const num = (n: number) => int.format(n);
export const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;

export function hours(minutes: number): string {
  if (minutes <= 0) return "0 h";
  if (minutes < 60) return `${minutes} min`;
  const h = minutes / 60;
  return `${h < 10 ? h.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : num(Math.round(h))} h`;
}

/** 20 dez 2026 */
const short = (d: Date, timeZone: string) =>
  d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone }).replace(/ de /g, " ").replace(".", "");

export const date = (iso: string | null) =>
  iso ? short(new Date(iso), TZ) : null;

/** 21:54, no horário de Brasília */
export const time = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

/** 20 dez 2026 às 21:54 */
export const dateTime = (iso: string | null) =>
  iso ? `${date(iso)} às ${time(iso)}` : null;

/** Datas sem horário (YYYY-MM-DD) não podem mudar de dia por causa do fuso. */
export const day = (ymd: string | null) =>
  ymd ? short(new Date(`${ymd}T12:00:00Z`), "UTC") : null;

export function ago(iso: string | null): string {
  if (!iso) return "nunca";
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 60 * 24) return `há ${Math.round(min / 60)} h`;
  const d = Math.round(min / 1440);
  if (d < 30) return d === 1 ? "ontem" : `há ${d} dias`;
  return date(iso)!;
}

export function rarity(percent: number | null): string | null {
  if (percent === null) return null;
  return `${percent.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export const monthLabel = (ym: string) =>
  new Date(`${ym}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).replace(".", "");

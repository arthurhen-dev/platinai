const ROMAN: Record<string, string> = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10", xi: "11", xii: "12", xiii: "13", xiv: "14", xv: "15", xvi: "16" };
/** "for Xbox One", "Deluxe Edition", "Director's Cut": muda o pacote, não o jogo. */
const PACK =
  / (?:for (?:xbox.*|windows.*)|xbox (?:one|series).*|windows(?: 10)?(?: edition)?|pc(?: edition)?|cross gen.*|legacy|enhanced|(?:standard|deluxe|gold|ultimate|complete|definitive|digital|premium|goty|game of year|console|launch|anniversary|special|collectors|legendary|directors cut|\d+(?:st|nd|rd|th) anniversary)(?: (?:edition|bundle|version|cut))?|edition|directors cut|bundle)$/;

/** Nome do jogo do jeito que dá para comparar entre lojas, com e sem a edição. */
export function artName(name: string): { full: string; base: string } {
  const full = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f™®©'’`]/g, "")
    .replace(/&/g, " and ")
    .replace(/\([^)]*(?:xbox|windows|pc|preview|series)[^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w !== "the")
    .map((w, i) => (i && ROMAN[w]) || w)
    .join(" ");
  let base = full;
  for (let next = base.replace(PACK, ""); next && next !== base; next = base.replace(PACK, "")) base = next;
  return { full, base };
}

/** 0 = mesmo nome, 1 = a loja vende uma edição dele, 2 = duas edições do mesmo jogo, 9 = outro jogo. */
export function sameGame(wanted: string, found: string): 0 | 1 | 2 | 9 {
  const a = artName(wanted);
  const b = artName(found);
  if (!a.full || !b.full) return 9;
  return a.full === b.full ? 0 : a.full === b.base ? 1 : a.base === b.base ? 2 : 9;
}

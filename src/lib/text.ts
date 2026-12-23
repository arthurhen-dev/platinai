/** Texto só com letras e números, sem acento, para comparar nomes: "Órbita™" vira "orbita". */
export const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}|['’™®©]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Busca que ignora acentos, maiúsculas e pontuação. Busca vazia acha tudo. */
export function matches(text: string, query: string): boolean {
  const q = plain(query);
  // Só símbolos na busca: compara do jeito que foi digitado.
  return q ? plain(text).includes(q) : text.includes(query.trim());
}

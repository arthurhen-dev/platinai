import type { Achievement } from "./types";

/** O que a Steam pede, inclusive nas conquistas que ela esconde. */
export const describe = (a: Achievement): string =>
  a.description ?? (a.hidden ? "A Steam não publicou a descrição desta conquista secreta." : "Sem descrição na Steam.");

import type { Achievement } from "./types";

/** O que a Steam pede, inclusive nas conquistas que ela esconde. */
export const describe = (a: Achievement): string =>
  a.description ?? (a.hidden ? "Conquista oculta. Descrição não disponível na Steam." : "Descrição não disponível na Steam.");

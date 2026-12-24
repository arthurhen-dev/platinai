import "server-only";
import { headers } from "next/headers";

/** A página está na janela principal do programa de PC (desktop/src/main.cjs), e não no overlay, no login ou no celular. */
export const inWindow = async () => /\bPlatinJanela\//.test((await headers()).get("user-agent") ?? "");

import "server-only";
import { cookies } from "next/headers";
import { parseTheme, skinOf, THEME_COOKIE } from "./theme";

/** O layout do tema escolhido, para quem monta a página no servidor. */
export const readSkin = async () => skinOf(parseTheme((await cookies()).get(THEME_COOKIE)?.value));

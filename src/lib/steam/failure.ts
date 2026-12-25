import "server-only";
import { fail } from "../http";
import { SteamError } from "./api";

/** Converte falhas da Steam em respostas que o usuário entende, sem vazar detalhes internos. */
export function steamFailure(error: unknown) {
  if (error instanceof SteamError) {
    if (error.kind === "key") return fail(502, "A chave da Steam configurada no servidor foi recusada.", "key");
    if (error.kind === "rate_limit") return fail(503, "A Steam limitou as consultas. Tente novamente em alguns minutos.", "rate_limit");
    return fail(503, "A Steam não respondeu. Tente novamente em instantes.", "unavailable");
  }
  console.error("Falha na sincronização", error);
  return fail(500, "Não foi possível salvar a atualização. Tente novamente.");
}

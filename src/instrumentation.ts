/** Em um servidor sempre ligado, a ronda das conquistas roda aqui mesmo. Em serverless, use WATCHER=off e /api/cron/vigiar. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { env, localMode, steamReady } = await import("./lib/env");
  const old = localMode() && process.env.OLD_SUPABASE_URL && process.env.OLD_SUPABASE_KEY;
  if (old) {
    const { importOld } = await import("./lib/local/import");
    // Sem internet agora, a cópia fica para a próxima abertura.
    await importOld(process.env.OLD_SUPABASE_URL!, process.env.OLD_SUPABASE_KEY!).then(
      (done) => done && console.log("Dados antigos trazidos para este PC"),
      (error) => console.error("Não deu para trazer os dados antigos", error instanceof Error ? error.message : error),
    );
  }
  // No programa de PC, quem vê o jogo aberto e as conquistas é o próprio programa.
  if (localMode() || !steamReady() || !env().watcher) return;
  const { runWatch } = await import("./lib/watch");
  const tick = () =>
    runWatch()
      .catch((error) => console.error("A ronda das conquistas falhou", error instanceof Error ? error.message : error))
      .finally(() => setTimeout(tick, 60_000).unref());
  setTimeout(tick, 5_000).unref();
}

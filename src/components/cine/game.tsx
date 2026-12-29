import { percent } from "@/lib/progress";
import type { Game } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Backdrop } from "../backdrop";
import { ProgressBar } from "../progress-bar";

/** Estação: página do jogo. A imagem dele é a tela, e o progresso e a próxima conquista flutuam sobre ela. */
export function CineHeader({ game, mine = true, info, tags, actions, note, side }: { game: Game; /** Falso no Explorar: o jogo não é da pessoa e não tem progresso */ mine?: boolean; info: React.ReactNode; tags: React.ReactNode; actions: React.ReactNode; note?: React.ReactNode; side?: React.ReactNode }) {
  return (
    <>
      <Backdrop game={game} />
      <header className="pb-6 pt-[clamp(8rem,100dvh-34rem,40dvh)] lg:pt-(--art-head)">
        <h1 className="display max-w-[32ch] text-3xl text-title">{game.name}</h1>
        {info}
        {tags}
        <div className={cn("mt-8 grid gap-6", side ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]" : "lg:grid-cols-[minmax(0,40rem)]")}>
          <section className={cn("cine-vidro flex flex-col gap-6 p-6", !mine && "w-fit")} aria-label={mine ? "Progresso" : "Loja"}>
            {mine && game.total > 0 && (
              <div>
                <div className="nums mb-3 flex items-baseline justify-between gap-4">
                  <span className="text-2xl font-semibold">{percent(game.unlocked, game.total)}%</span>
                  <span className="text-ink-2">
                    {game.unlocked} de {game.total} conquistas
                  </span>
                </div>
                <ProgressBar unlocked={game.unlocked} total={game.total} label="Progresso nas conquistas" />
              </div>
            )}
            <div className="mt-auto flex flex-wrap gap-3">{actions}</div>
            {note}
          </section>
          {side}
        </div>
      </header>
    </>
  );
}

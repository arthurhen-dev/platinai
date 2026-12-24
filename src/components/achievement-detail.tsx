import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canResearch } from "@/lib/guides/provider";
import { CATEGORY_LABEL } from "@/lib/classify";
import { describe } from "@/lib/describe";
import { dateTime, hours, rarity } from "@/lib/format";
import type { Repo } from "@/lib/repo";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./art";
import { Checklist } from "./checklist";
import { ClassifyDialog } from "./classify";
import { GenerateGuide } from "./generate-guide";
import { GuideView, SearchLinks } from "./guides";
import { FocusToggle } from "./toggles";
import { TranslateNow } from "./translate-now";

/** Mesma tela no app e no overlay; no overlay ela fica em uma coluna estreita. */
export async function AchievementDetail({ repo, appId, apiName, base, dense }: { repo: Repo; appId: number; apiName: string; base: string; dense?: boolean }) {
  const game = await repo.game(appId);
  if (!game) notFound();
  const [achievements, guide, checklist] = await Promise.all([
    repo.achievements(appId),
    repo.guide(appId, apiName),
    repo.checklist(appId, apiName),
  ]);
  const a = achievements.find((x) => x.apiName === apiName);
  if (!a) notFound();

  const by = (origin: string) =>
    origin === "user" ? "definido por você" : origin === "estimate" ? "estimativa pelo texto" : a.facts?.sourceUrl ? "confirmado por fonte" : "dado de exemplo";
  const fromGuide = guide ? (guide.status === "verified" ? "segundo o guia" : guide.status === "demo" ? "dado de exemplo" : "segundo o guia, não revisado") : "";
  const missable = a.missable ?? guide?.missable ?? null;
  const online = a.onlineOrigin === "verified" ? a.online : (guide?.online ?? a.online);
  const difficulty = a.facts?.difficulty ?? guide?.difficulty ?? null;
  const minutes = a.facts?.estMinutes ?? guide?.estMinutes ?? null;
  const details: [string, string, string?][] = [
    ["Raridade", a.percent === null ? "A Steam não informa" : `${rarity(a.percent)} dos jogadores`],
    ["Tipo", CATEGORY_LABEL[a.category], by(a.categoryOrigin)],
    [
      "Perdível",
      missable === null ? "Não confirmado" : missable ? "Sim" : "Não",
      a.missableOrigin ? by(a.missableOrigin) : missable !== null ? fromGuide : undefined,
    ],
    ["Multiplayer ou coop", online ? "Sim" : guide?.online === false || a.onlineOrigin === "verified" ? "Não" : "Não mencionado", online && guide?.online == null ? by(a.onlineOrigin) : undefined],
    ["Dificuldade", difficulty ? `${difficulty} de 5` : "Ainda não sabemos", difficulty ? (a.facts?.difficulty ? by("verified") : fromGuide) : undefined],
    ["Tempo", minutes ? `Cerca de ${hours(minutes)}` : "Ainda não sabemos", minutes ? "estimativa" : undefined],
  ];

  return (
    <article>
      {/* No app, o botão de voltar já está em cima: aqui fica só o caminho para o jogo. */}
      <Link href={`${base}/${appId}`} data-chrome className="inline-flex h-9 items-center gap-2 text-sm text-ink-2 hover:text-ink">
        {dense && <ArrowLeft className="size-4" />} {game.name}
      </Link>
      <header className={cn("mt-3 flex items-start gap-4", !dense && "sm:gap-6")}>
        <span className={cn("shrink-0 rounded-md p-[3px]", a.unlocked && "metal")}>
          <AchievementIcon achievement={a} className={dense ? "size-14" : "size-16 sm:size-24"} />
        </span>
        <div className="min-w-0">
          <h1 className={cn("display", dense ? "text-xl" : "text-2xl sm:text-3xl")}>{a.name}</h1>
          <p className="mt-1.5 max-w-[60ch] text-ink-2">{describe(a)}</p>
          {a.original && a.original.name !== a.name && <p className="mt-1.5 text-sm text-ink-3">Na Steam: {a.original.name}</p>}
          {a.untranslated && <TranslateNow appId={appId} />}
          <p className={cn("mt-2 text-sm font-medium", a.unlocked ? "text-done" : "text-blue-ink")}>
            {a.unlocked ? `Desbloqueada${a.unlockedAt ? ` em ${dateTime(a.unlockedAt)}` : ""}` : "Bloqueada"}
          </p>
        </div>
      </header>
      <div className="mt-5 flex flex-wrap gap-2" data-chrome>
        {!a.unlocked && <FocusToggle appId={appId} apiName={apiName} name={a.name} active={game.activeApiName === apiName} />}
        <ClassifyDialog a={a} />
      </div>
      {a.facts?.note && <p className="mt-5 max-w-[68ch] border-l-2 border-rose pl-3">{a.facts.note}</p>}

      <div className={cn("mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-10", !dense && "lg:grid-cols-[minmax(0,1fr)_20rem]")}>
        <section className={cn("order-2", !dense && "lg:order-1")}>
          <h2 className="display mb-4 text-lg">Como desbloquear</h2>
          {guide ? (
            <GuideView guide={guide} />
          ) : (
            <div className="grid gap-5">
              <p className="max-w-[64ch] text-ink-2">
                Ainda não pesquisamos esta conquista. Pesquise nos sites abaixo e anote os passos na sua lista.
              </p>
              {repo.mode === "steam" && canResearch() && <GenerateGuide appId={appId} apiName={apiName} />}
            </div>
          )}
          <h3 className="mb-3 mt-8 font-medium">Pesquisar esta conquista</h3>
          <SearchLinks game={game.name} achievement={a.original?.name ?? a.name} />
          {a.facts?.sourceUrl && (
            <p className="mt-4 text-sm text-ink-2">
              Classificação confirmada em{" "}
              <a className="text-ink underline underline-offset-3" href={a.facts.sourceUrl} target="_blank" rel="noreferrer">
                {new URL(a.facts.sourceUrl).hostname}
              </a>
              .
            </p>
          )}
        </section>
        <div className={cn("grid content-start gap-10", dense ? "order-1" : "max-lg:contents lg:order-2")}>
          {!a.unlocked && (
            <section className="order-1">
              <h2 className="display mb-3 text-lg">Seus passos</h2>
              <Checklist appId={appId} apiName={apiName} items={checklist} guideSteps={guide?.steps ?? []} />
            </section>
          )}
          <section className={dense ? "hidden" : "order-3"}>
            <h2 className="display mb-2 text-lg">Detalhes</h2>
            <dl>
              {details.map(([label, value, origin]) => (
                <div key={label} className="grid grid-cols-[8.5rem_1fr] gap-3 border-b border-line py-2.5 text-sm">
                  <dt className="text-ink-2">{label}</dt>
                  <dd>
                    {value}
                    {origin && <span className="block text-xs text-ink-3">{origin}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </article>
  );
}

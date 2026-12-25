import { ExternalLink, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { describe } from "@/lib/describe";
import { dateTime, hours, plural, rarity } from "@/lib/format";
import { searchLinks } from "@/lib/links";
import type { Achievement, Guide, PlatinumGuide } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./art";
import { Deadline, Tag } from "./tags";
import { FocusToggle } from "./toggles";

/** Só na demonstração: avisa que o guia é fictício. As fontes dos guias reais ficam nos arquivos, fora da tela (pedido do usuário). */
function DemoNote({ status }: { status: PlatinumGuide["status"] }) {
  if (status !== "demo") return null;
  return (
    <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-2">
      <Tag tone="dashed">Guia de exemplo</Tag>
      <span>Conteúdo fictício, só para mostrar como um guia aparece.</span>
    </p>
  );
}

export function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex w-fit gap-3 rounded-md bg-rose-deep px-3 py-2.5 text-sm text-ink">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-rose" aria-label="Aviso" />
      <span className="leitura">{children}</span>
    </p>
  );
}

function Bullets({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-2 font-medium">{title}</h3>
      <ul className="grid list-disc gap-2 pl-5 text-ink-2 marker:text-ink-3">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

export function GuideView({ guide }: { guide: Guide }) {
  return (
    <div className="leitura grid gap-6">
      <DemoNote status={guide.status} />
      {guide.warnings.map((w) => (
        <Warning key={w}>{w}</Warning>
      ))}
      <div>
        <p className="font-medium">{guide.objective}</p>
      </div>
      {guide.strategy && (
        <div>
          <h3 className="mb-2 font-medium">Estratégia recomendada</h3>
          <p className="text-ink-2">{guide.strategy}</p>
        </div>
      )}
      {guide.steps.length > 0 && <div>
        <h3 className="mb-2 font-medium">Passo a passo</h3>
        <ol className="grid gap-3">
          {guide.steps.map((s, i) => (
            <li key={i} className="grid grid-cols-[1.75rem_1fr]">
              <span className="display nums text-blue-ink">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </div>}
      <Bullets title="Dicas" items={guide.tips} />
      <Bullets title="Onde costuma dar errado" items={guide.pitfalls} />
    </div>
  );
}

export function SearchLinks({ game, achievement }: { game: string; achievement?: string }) {
  return (
    <ul className="grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-3">
      {searchLinks(game, achievement).map((l) => (
        <li key={l.label} className="bg-pop">
          <a href={l.url} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-between gap-3 px-4 text-sm hover:bg-raise">
            {l.label}
            <ExternalLink className="size-4 shrink-0 text-ink-3" aria-label="(abre em outra janela)" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Há jogos com milhares de conquistas: cada etapa mostra até aqui, e a aba Conquistas tem todas. */
const LIMIT = 60;

/** Guia de 100% do jogo inteiro. Etapas concluídas encolhem; a atual fica em destaque. */
export function PlatinumGuideView({ guide, achievements, base, active, children }: { guide: PlatinumGuide; achievements: Achievement[]; base: string | null; active?: string | null; children?: React.ReactNode }) {
  const by = new Map(achievements.map((a) => [a.apiName, a]));
  const stages = guide.stages.map((s) => {
    const items = s.achievements.flatMap((id) => by.get(id) ?? []);
    return { ...s, items, done: items.length > 0 && items.every((a) => a.unlocked) };
  });
  const current = stages.findIndex((s) => !s.done);
  const placed = new Set(stages.flatMap((s) => s.achievements));
  const loose = achievements.filter((a) => !a.unlocked && !placed.has(a.apiName));
  return (
    <div>
      <DemoNote status={guide.status} />
      <p className="leitura">{guide.summary}</p>
      {(guide.playthroughs || guide.estHours) && (
        <p className="nums mt-2 text-sm text-ink-2">
          {[
            guide.playthroughs && plural(guide.playthroughs, "partida", "partidas"),
            guide.estHours && `cerca de ${hours(guide.estHours * 60)} (estimativa)`,
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}
      {children}
      <ol className="mt-6">
        {stages.map((s, i) => (
          <li key={i} className="grid grid-cols-[2.25rem_1fr]">
            <span className="flex flex-col items-center">
              <span
                className={cn(
                  "display nums grid size-7 shrink-0 place-items-center rounded-sm text-sm",
                  s.done ? "plate text-bg" : i === current ? "bg-cta text-on-cta" : "border border-edge text-ink-2",
                )}
              >
                {i + 1}
              </span>
              {i < stages.length - 1 && <span className={cn("w-px flex-1", s.done ? "bg-done-2" : "bg-line")} />}
            </span>
            <details open={i === current} className="min-w-0 pb-6 pl-3">
              <summary className="cursor-pointer list-none pointer-coarse:pb-4 [&::-webkit-details-marker]:hidden">
                <span className={cn("display text-lg leading-7", s.done && "text-ink-2")}>{s.title}</span>
                <span className="nums ml-3 text-sm text-ink-3">
                  {s.items.length > 0 && `${s.items.filter((a) => a.unlocked).length}/${s.items.length}`}
                </span>
              </summary>
              <div className="@container mt-2 grid gap-3">
                {s.warnings.map((w) => (
                  <Warning key={w}>{w}</Warning>
                ))}
                <p className="leitura text-ink-2">{s.body}</p>
                {/* O texto fica em uma linha boa de ler; quem usa a largura da tela são as conquistas. */}
                <ul className={cn("grid gap-1", s.items.length > 1 && "gap-x-10 @min-[56rem]:grid-cols-2 @min-[96rem]:grid-cols-3")}>
                  {s.items.slice(0, LIMIT).map((a) => {
                    const row = (
                      <>
                        <AchievementIcon achievement={a} className="size-10" />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-medium">{a.name}</span>
                            {a.missable && !a.unlocked && <Tag tone="rose">Perdível</Tag>}
                          </span>
                          {a.unlocked ? (
                            <span className="nums block text-sm text-done-2">Feita{a.unlockedAt && ` em ${dateTime(a.unlockedAt)}`}</span>
                          ) : (
                            <>
                              <span className="leitura block text-sm text-ink-2">{a.how ?? describe(a)}</span>
                              {a.missable && a.missableWhen && <Deadline>{a.missableWhen}</Deadline>}
                            </>
                          )}
                        </span>
                        {guide.status === "auto" && a.percent !== null && <span className="nums shrink-0 self-center pr-1 text-xs text-ink-3">{rarity(a.percent)}</span>}
                      </>
                    );
                    return (
                      <li key={a.apiName} className="flex min-w-0 items-center gap-1">
                        {base ? (
                          <>
                            <Link href={`${base}/${a.appId}/${encodeURIComponent(a.apiName)}`} className="flex min-w-0 flex-1 items-start gap-3 rounded-md py-2 hover:bg-raise">
                              {row}
                            </Link>
                            {a.unlocked ? <span className="w-10 shrink-0" aria-hidden="true" /> : <FocusToggle appId={a.appId} apiName={a.apiName} name={a.name} active={active === a.apiName} compact />}
                          </>
                        ) : (
                          <span className="flex min-w-0 flex-1 items-start gap-3 py-2">{row}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {s.items.length > LIMIT && <p className="nums text-sm text-ink-2">E mais {s.items.length - LIMIT} na aba Conquistas.</p>}
              </div>
            </details>
          </li>
        ))}
      </ol>
      {loose.length > 0 && (
        <p className="leitura border-l-2 border-edge pl-3 text-sm text-ink-2">
          {plural(loose.length, "conquista pendente ficou", "conquistas pendentes ficaram")} fora deste roteiro: {loose.map((a) => a.name).join(", ")}.
        </p>
      )}
    </div>
  );
}

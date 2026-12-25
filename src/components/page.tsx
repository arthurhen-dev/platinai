import { cn } from "@/lib/utils";

export function PageHeader({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="display text-[2.125rem]">{title}</h1>
        {children && <p className="mt-1.5 max-w-[62ch] text-ink-2">{children}</p>}
      </div>
      {action}
    </header>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("mt-12", className)}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="display text-[1.375rem]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Parte de Ajustes: o nome à esquerda e as opções ao lado. Em tela estreita, um embaixo do outro. */
export function SettingsRow({ title, icon, children, className }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("border-t border-line py-8 first-of-type:border-t-0 first-of-type:pt-0 lg:grid lg:grid-cols-[13rem_minmax(0,42rem)] lg:gap-x-10", className)}>
      <h2 className={cn("display mb-4 text-lg", icon && "flex items-center gap-2.5 self-start")}>
        {icon}
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function Empty({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="group-box px-5 py-10 sm:px-8">
      <h3 className="font-medium">{title}</h3>
      <p className="mt-1 max-w-[58ch] text-ink-2">{children}</p>
      {action && <div className="mt-5 flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** Números em linha, separados por fios, sem caixas. */
export function Figures({ items }: { items: { label: string; value: string; complete?: boolean }[] }) {
  return (
    <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-3 lg:flex">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col-reverse border-b border-line py-3.5 pr-4 max-sm:last:odd:col-span-2 lg:flex-1">
          <dt className="text-[0.8125rem] text-ink-2">{i.label}</dt>
          <dd className={cn("display nums text-xl sm:text-2xl", i.complete && "text-done")}>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

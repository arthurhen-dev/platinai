import { cn } from "@/lib/utils";

export function PageHeader({ title, badge, children, action }: { title: string; /** Marcador ao lado do título */ badge?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className={cn("display text-3xl", badge && "flex items-center gap-3")}>
          {title}
          {badge}
        </h1>
        {children && <p className="leitura mt-2 text-ink-2">{children}</p>}
      </div>
      {action}
    </header>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section data-secao className={cn("mt-12", className)}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="display text-xl">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Parte de Ajustes. */
export function SettingsRow({ title, icon, children, className }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section data-ajuste className={cn("@container", className)}>
      <h2 className={cn("display mb-4 text-xl", icon && "flex items-center gap-3")}>
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Empty({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="group-box px-6 py-10">
      <h3 className="font-medium">{title}</h3>
      <p className="leitura mt-2 text-ink-2">{children}</p>
      {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}

/** Números em linha, separados por fios, sem caixas. */
export function Figures({ items }: { items: { label: string; value: string; complete?: boolean }[] }) {
  return (
    <dl data-numeros className="grid grid-cols-2 border-t border-line sm:grid-cols-3 lg:flex">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col-reverse gap-1 border-b border-line py-5 pr-4 max-sm:last:odd:col-span-2 lg:flex-1">
          <dt className="text-xs text-ink-2">{i.label}</dt>
          <dd className={cn("display nums text-xl sm:text-2xl", i.complete && "text-done")}>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

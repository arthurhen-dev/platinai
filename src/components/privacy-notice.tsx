import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { SyncButton } from "./sync";
import { Button } from "./ui/button";

export function PrivacyNotice({ className }: { className?: string }) {
  return (
    <section className={cn("rounded-lg border border-rose/40 bg-rose-deep p-5", className)}>
      <h2 className="font-medium">Perfil da Steam privado</h2>
      <p className="mt-1 max-w-[64ch] text-ink-2">
        Defina “Meu perfil” e “Detalhes dos jogos” como públicos na Steam e atualize os jogos. A alteração pode levar alguns minutos.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild variant="primary">
          <a href="https://steamcommunity.com/my/edit/settings" target="_blank" rel="noreferrer">
            Abrir privacidade da Steam <ExternalLink />
          </a>
        </Button>
        <SyncButton />
      </div>
    </section>
  );
}

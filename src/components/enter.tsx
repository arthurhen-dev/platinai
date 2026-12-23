"use client";

import { useState } from "react";
import { toast } from "sonner";
import { desktop } from "./desktop";
import { Button } from "./ui/button";

/** No programa de PC, o login abre em uma janela própria, com o endereço da Steam visível. */
export function SteamButton({ overlay, outline, children }: { overlay?: boolean; outline?: boolean; children: React.ReactNode }) {
  return (
    <Button asChild variant={outline ? "outline" : "primary"} size={outline ? "md" : "lg"} className="w-full">
      <a
        href={`/api/auth/steam${overlay ? "?destino=overlay" : ""}`}
        onClick={(e) => {
          const bridge = desktop();
          if (!bridge) return;
          e.preventDefault();
          bridge.login();
        }}
      >
        {children}
      </a>
    </Button>
  );
}

export function DemoButton({ to = "/painel" }: { to?: "/painel" | "/overlay" }) {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="primary"
      size="lg"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        const res = await fetch("/api/auth/demo", { method: "POST" }).catch(() => null);
        if (res?.ok) window.location.assign(to);
        else {
          setPending(false);
          toast.error("Não consegui abrir a demonstração. Confira se APP_URL é o endereço que você está usando.");
        }
      }}
    >
      Abrir a demonstração
    </Button>
  );
}

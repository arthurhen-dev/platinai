"use client";

import { useEffect } from "react";
import { Button } from "./ui/button";

export function ErrorView({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="py-16">
      <h1 className="display text-3xl">Não foi possível carregar a tela</h1>
      <p className="mt-2 max-w-[56ch] text-ink-2">Nenhum dado foi perdido. Tente novamente.</p>
      <Button variant="primary" className="mt-6" onClick={retry}>
        Tentar novamente
      </Button>
    </div>
  );
}

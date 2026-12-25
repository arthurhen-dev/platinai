import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-3 px-6">
      <Logo />
      <h1 className="display mt-6 text-3xl">Página não encontrada</h1>
      <p className="text-ink-2">A página não existe ou o jogo não está na sua biblioteca.</p>
      <div className="mt-3">
        <Button asChild variant="primary">
          <Link href="/painel">Ir para o Início</Link>
        </Button>
      </div>
    </main>
  );
}

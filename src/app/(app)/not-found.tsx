import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Dentro do app a moldura já tem a marca e o Voltar do topo: aqui fica só o recado, no meio do espaço livre. */
export default function NotFound() {
  return (
    <div data-vazio className="grid min-h-[calc(100dvh-20rem)] place-content-center text-center">
      <h1 className="display text-3xl">Página não encontrada</h1>
      <p className="leitura mt-2 text-ink-2">A página não existe ou o jogo não está na sua biblioteca.</p>
      <div className="mt-6">
        <Button asChild variant="primary">
          <Link href="/painel">Ir para o Início</Link>
        </Button>
      </div>
    </div>
  );
}

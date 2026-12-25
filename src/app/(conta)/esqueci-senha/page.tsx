import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth-forms";
import { Notice } from "@/components/notice";
import { localMode } from "@/lib/env";

export const metadata: Metadata = { title: "Nova senha" };

export default async function ForgotPage({ searchParams }: PageProps<"/esqueci-senha">) {
  if (localMode()) redirect("/painel");
  return (
    <>
      <h1 className="display text-3xl">Crie uma nova senha</h1>
      <p className="mb-6 mt-2 text-ink-2">Enviamos um link para o e-mail da sua conta. Abra-o neste mesmo navegador.</p>
      <Notice query={await searchParams} />
      <ResetForm />
      <p className="mt-10 border-t border-line pt-5 text-sm">
        <Link href="/entrar" className="underline decoration-edge underline-offset-4 hover:decoration-ink">
          Voltar para entrar
        </Link>
      </p>
    </>
  );
}

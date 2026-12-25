import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth-forms";
import { Notice } from "@/components/notice";
import { getRepo } from "@/lib/session";
import { localMode } from "@/lib/env";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage({ searchParams }: PageProps<"/criar-conta">) {
  if (localMode()) redirect("/painel");
  if (await getRepo()) redirect("/painel");
  return (
    <>
      <h1 className="display text-3xl">Crie sua conta</h1>
      <p className="mb-6 mt-2 text-ink-2">Leva um minuto. Depois é só conectar sua Steam.</p>
      <Notice query={await searchParams} />
      <SignUpForm />
      <p className="mt-10 border-t border-line pt-5 text-sm text-ink-2">
        Já tem conta?{" "}
        <Link href="/entrar" className="text-ink underline decoration-edge underline-offset-4 hover:decoration-ink">
          Entrar
        </Link>
      </p>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth-forms";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { getRepo } from "@/lib/session";
import { localMode } from "@/lib/env";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage({ searchParams }: PageProps<"/entrar">) {
  if (localMode()) redirect("/painel");
  if (await getRepo()) redirect("/painel");
  return (
    <>
      <h1 className="display mb-6 text-3xl">Bom te ver de novo</h1>
      <Notice query={await searchParams} />
      <SignInForm />
      <div className="mt-10 grid gap-6 border-t border-line pt-5 text-sm text-ink-2">
        <div>
          <Button asChild className="w-full">
            <a href="/api/auth/steam">Entrar com a Steam</a>
          </Button>
          <p className="mt-2">Só funciona se sua Steam já estiver conectada.</p>
        </div>
        <p>
          Ainda não tem conta?{" "}
          <Link href="/criar-conta" className="text-ink underline decoration-edge underline-offset-4 hover:decoration-ink">
            Criar conta
          </Link>
        </p>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/components/auth-forms";
import { getRepo } from "@/lib/session";
import { localMode } from "@/lib/env";

export const metadata: Metadata = { title: "Nova senha" };

export default async function NewPasswordPage() {
  if (localMode()) redirect("/painel");
  const repo = await getRepo();
  if (!repo || repo.mode === "demo") redirect("/esqueci-senha?erro=link");
  return (
    <>
      <h1 className="display mb-7 text-3xl">Escolha a nova senha</h1>
      <NewPasswordForm />
    </>
  );
}

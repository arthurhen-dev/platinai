"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { env, steamReady } from "@/lib/env";
import { allow, clientIp } from "@/lib/limits";
import { adminClient, userClient } from "@/lib/supabase/server";

export interface AuthState {
  error?: string;
  field?: "email" | "password";
  /** E-mail para onde o link foi enviado */
  sentTo?: string;
  email?: string;
  /** A conta existe, mas o e-mail não foi confirmado */
  unconfirmed?: boolean;
}

const email = z.string().trim().toLowerCase().pipe(z.email().max(200));
// O bcrypt do Supabase considera só os primeiros 72 bytes.
const password = z.string().min(8).refine((v) => Buffer.byteLength(v) <= 72);
const TOO_MANY = "Muitas tentativas seguidas. Espere alguns minutos.";
const confirmUrl = (next?: string) => `${env().appUrl}/auth/confirmar${next ? `?proximo=${next}` : ""}`;

async function guard(action: string, address: string) {
  return (await allow(`${action}-ip`, await clientIp(), 30, 600)) && (await allow(`${action}-email`, address, 8, 600));
}

function readCredentials(form: FormData): { email: string; password: string } | AuthState {
  const typed = String(form.get("email") ?? "").slice(0, 200);
  const e = email.safeParse(typed);
  if (!e.success) return { error: "Digite um e-mail válido, como nome@exemplo.com.", field: "email", email: typed };
  const p = password.safeParse(form.get("password"));
  if (!p.success) return { error: "A senha precisa ter de 8 a 72 caracteres.", field: "password", email: typed };
  return { email: e.data, password: p.data };
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  if (!steamReady()) return { error: "O cadastro ainda não foi configurado neste servidor." };
  const input = readCredentials(form);
  if (!("password" in input)) return input;
  if (!(await guard("cadastro", input.email))) return { error: TOO_MANY, email: input.email };
  const db = await userClient();
  if (!env().emailConfirm) {
    const { error } = await adminClient().auth.admin.createUser({ ...input, email_confirm: true });
    if (error?.code === "weak_password") return { error: "Essa senha é fácil de adivinhar. Escolha outra.", field: "password", email: input.email };
    if (error?.code === "email_exists") return { error: "Já existe uma conta com este e-mail. Toque em Entrar.", field: "email", email: input.email };
    const { error: signInError } = error ? { error } : await db.auth.signInWithPassword(input);
    if (signInError) {
      console.error("Falha no cadastro", signInError.code ?? signInError.message);
      return { error: "Não foi possível criar a conta agora. Confira sua internet e tente de novo.", email: input.email };
    }
    redirect("/conectar");
  }
  const { data, error } = await db.auth.signUp({ ...input, options: { emailRedirectTo: confirmUrl() } });
  if (error) {
    if (error.code === "weak_password") return { error: "Essa senha é fácil de adivinhar. Escolha outra.", field: "password", email: input.email };
    if (error.code !== "user_already_exists") {
      console.error("Falha no cadastro", error.code ?? error.message);
      return { error: "Não foi possível criar a conta agora. Tente de novo em alguns minutos.", email: input.email };
    }
  }
  if (data.session) redirect("/conectar");
  // A mesma resposta para e-mail novo ou já usado: não revela quem tem conta.
  return { sentTo: input.email };
}

export async function resendConfirmation(address: string): Promise<AuthState> {
  const parsed = email.safeParse(address);
  if (!parsed.success || !steamReady()) return { error: "E-mail inválido." };
  if (!(await allow("reenvio", parsed.data, 3, 900))) return { error: TOO_MANY };
  await (await userClient()).auth.resend({ type: "signup", email: parsed.data, options: { emailRedirectTo: confirmUrl() } });
  return { sentTo: parsed.data };
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  if (!steamReady()) return { error: "O login ainda não foi configurado neste servidor." };
  const input = readCredentials(form);
  if (!("password" in input)) return { ...input, ...(input.field === "password" && { error: "E-mail ou senha incorretos." }) };
  if (!(await guard("entrada", input.email))) return { error: TOO_MANY, email: input.email };
  const { data, error } = await (await userClient()).auth.signInWithPassword(input);
  if (error) {
    if (error.code === "email_not_confirmed") return { error: "Falta confirmar seu e-mail.", unconfirmed: true, email: input.email };
    if (error.code === "invalid_credentials") return { error: "E-mail ou senha incorretos.", field: "password", email: input.email };
    console.error("Falha no login", error.code ?? error.message);
    return { error: "Não foi possível entrar agora. Tente de novo em alguns minutos.", email: input.email };
  }
  await adminClient().from("profiles").update({ last_login_at: new Date().toISOString() }).eq("id", data.user.id);
  redirect(form.get("destino") === "overlay" ? "/overlay?entrou=1" : "/painel");
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  if (!steamReady()) return { error: "O login ainda não foi configurado neste servidor." };
  const typed = String(form.get("email") ?? "").slice(0, 200);
  const parsed = email.safeParse(typed);
  if (!parsed.success) return { error: "Digite um e-mail válido, como nome@exemplo.com.", field: "email", email: typed };
  if (!(await allow("senha-ip", await clientIp(), 10, 900)) || !(await allow("senha-email", parsed.data, 3, 900))) return { error: TOO_MANY, email: typed };
  const { error } = await (await userClient()).auth.resetPasswordForEmail(parsed.data, { redirectTo: confirmUrl("nova-senha") });
  if (error) console.error("Falha ao pedir nova senha", error.code ?? error.message);
  return { sentTo: parsed.data };
}

/** Só vale logo depois de abrir o link do e-mail: uma sessão antiga esquecida aberta não troca a senha. */
export async function setPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return { error: "A senha precisa ter de 8 a 72 caracteres.", field: "password" };
  const db = await userClient();
  const { data } = await db.auth.getClaims();
  const amr = (data?.claims?.amr ?? []) as { method: string; timestamp: number }[];
  const fresh = Array.isArray(amr) && amr.some((a) => a.method !== "password" && Date.now() / 1000 - a.timestamp < 20 * 60);
  if (!fresh) redirect("/esqueci-senha?erro=link");
  const { error } = await db.auth.updateUser({ password: parsed.data });
  if (error?.code === "same_password") return { error: "Essa já é a sua senha. Escolha outra.", field: "password" };
  if (error?.code === "weak_password") return { error: "Essa senha é fácil de adivinhar. Escolha outra.", field: "password" };
  if (error) return { error: "Não foi possível trocar a senha. Peça um novo link." };
  await db.auth.signOut({ scope: "others" });
  redirect("/painel?aviso=senha");
}

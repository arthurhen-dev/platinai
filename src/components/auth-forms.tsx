"use client";

import { Eye, EyeOff, MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { requestReset, resendConfirmation, setPassword, signIn, signUp, type AuthState } from "@/app/auth-actions";
import { Button } from "./ui/button";
import { Input } from "./ui/field";

function Field({ state, name, label, hint, ...props }: { state: AuthState; name: "email" | "password"; label: string; hint?: string } & React.ComponentProps<"input">) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const wrong = state.field === name;
  // Depois de um erro, o foco vai para o campo que precisa mudar.
  useEffect(() => {
    if (wrong) ref.current?.focus();
  }, [wrong, state]);
  const secret = name === "password";
  const note = wrong ? state.error : hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <span className="relative block">
        <Input
          ref={ref}
          id={id}
          name={name}
          required
          type={secret ? (visible ? "text" : "password") : "email"}
          aria-invalid={wrong || undefined}
          aria-describedby={note ? `${id}-nota` : undefined}
          className={`h-12 ${secret ? "pr-12" : ""} ${wrong ? "border-rose" : ""}`}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...props}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            aria-label={visible ? "Esconder senha" : "Mostrar senha"}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center text-ink-2 hover:text-ink"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </span>
      {note && (
        <p id={`${id}-nota`} className={`mt-1.5 text-sm ${wrong ? "text-rose" : "text-ink-2"}`} role={wrong ? "alert" : undefined}>
          {note}
        </p>
      )}
    </div>
  );
}

const General = ({ state }: { state: AuthState }) =>
  state.error && !state.field ? (
    <p role="alert" className="rounded-md bg-rose-deep px-4 py-3 text-sm">
      {state.error}
    </p>
  ) : null;

const Submit = ({ pending, idle, busy }: { pending: boolean; idle: string; busy: string }) => (
  <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
    {pending ? busy : idle}
  </Button>
);

const link = "text-ink underline decoration-edge underline-offset-4 hover:decoration-ink";

function Resend({ address }: { address: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={`${link} text-sm disabled:opacity-50`}
      onClick={() =>
        start(async () => {
          const r = await resendConfirmation(address);
          if (r.error) toast.error(r.error);
          else toast.success("Enviamos outro link.");
        })
      }
    >
      Enviar o link de novo
    </button>
  );
}

function Sent({ address, children, resend }: { address: string; children: React.ReactNode; resend?: boolean }) {
  return (
    <div role="status" className="grid gap-3">
      <MailCheck className="size-8 text-blue-ink" aria-hidden="true" />
      <h2 className="display text-xl">Abra seu e-mail</h2>
      <p className="text-ink-2">
        {children} <strong className="break-all font-medium text-ink">{address}</strong>. Se não chegar em alguns minutos, veja a caixa de spam.
      </p>
      {resend && (
        <p>
          <Resend address={address} />
        </p>
      )}
    </div>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  if (state.sentTo) {
    return (
      <Sent address={state.sentTo} resend>
        Se este e-mail ainda não tinha conta, um link de confirmação foi para
      </Sent>
    );
  }
  return (
    <form action={action} className="grid gap-5">
      <General state={state} />
      <Field state={state} name="email" label="E-mail" autoComplete="email" inputMode="email" defaultValue={state.email} />
      <Field state={state} name="password" label="Senha" hint="Pelo menos 8 caracteres. Não use a senha da Steam." autoComplete="new-password" minLength={8} />
      <Submit pending={pending} idle="Criar conta" busy="Criando conta" />
      <p className="text-sm text-ink-2">
        Ao criar a conta, você concorda com a{" "}
        <Link href="/privacidade" className={link}>
          política de privacidade
        </Link>
        .
      </p>
    </form>
  );
}

export function SignInForm({ overlay }: { overlay?: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  return (
    <form action={action} className="grid gap-5">
      <General state={state} />
      {state.unconfirmed && state.email && (
        <p className="-mt-3 text-sm text-ink-2">
          Abra o link que enviamos para {state.email}. <Resend address={state.email} />
        </p>
      )}
      {overlay && <input type="hidden" name="destino" value="overlay" />}
      <Field state={state} name="email" label="E-mail" autoComplete="email" inputMode="email" defaultValue={state.email} />
      <Field state={state} name="password" label="Senha" autoComplete="current-password" />
      <Submit pending={pending} idle="Entrar" busy="Entrando" />
      <p className="text-sm">
        <Link href="/esqueci-senha" className={link} target={overlay ? "_blank" : undefined}>
          Esqueci minha senha
        </Link>
      </p>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestReset, {});
  if (state.sentTo) return <Sent address={state.sentTo}>Se houver uma conta com este e-mail, o link para criar uma nova senha foi para</Sent>;
  return (
    <form action={action} className="grid gap-5">
      <General state={state} />
      <Field state={state} name="email" label="E-mail" autoComplete="email" inputMode="email" defaultValue={state.email} />
      <Submit pending={pending} idle="Enviar link" busy="Enviando" />
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(setPassword, {});
  return (
    <form action={action} className="grid gap-5">
      <General state={state} />
      <Field state={state} name="password" label="Nova senha" hint="Pelo menos 8 caracteres." autoComplete="new-password" minLength={8} />
      <Submit pending={pending} idle="Salvar senha" busy="Salvando" />
    </form>
  );
}

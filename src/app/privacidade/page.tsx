import type { Metadata } from "next";
import Link from "next/link";
import { BackFace } from "@/components/back-button";
import { Logo } from "@/components/logo";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Política de privacidade" };

const PARTS: { title: string; items: string[] }[] = [
  {
    title: "O que guardamos",
    items: [
      "Seu e-mail e sua senha. A senha é guardada embaralhada: ninguém consegue lê-la.",
      "Da Steam: seu identificador, nome, foto, lista de jogos, horas jogadas e conquistas com data.",
      "Enquanto você joga: qual jogo está aberto, quando a sessão começou e quando terminou.",
      "O que você cria aqui: sua lista de jogos para platinar, a conquista que aparece no jogo, seus passos e suas metas.",
      "Se você ligar as notificações: o endereço que o navegador usa para entregá-las neste aparelho.",
    ],
  },
  {
    title: "Para que usamos",
    items: [
      "Para mostrar seu progresso e os guias, manter celular e PC iguais e avisar quando sai uma conquista.",
      "Não vendemos seus dados, não mostramos anúncios e não criamos perfis públicos.",
    ],
  },
  {
    title: "Com quem os dados passam",
    items: [
      "Supabase, que guarda o banco de dados e as contas, e a empresa que hospeda este servidor.",
      "Steam, de onde vêm os jogos e as conquistas. As imagens carregam direto dos servidores dela, que recebem seu endereço de IP.",
      "Lojas da Microsoft e da PlayStation, de onde vêm algumas imagens de fundo. Elas também recebem seu endereço de IP.",
      "O serviço de notificação do seu navegador (Google, Apple, Mozilla ou Microsoft), se você ligar os avisos.",
    ],
  },
  {
    title: "Por quanto tempo",
    items: [
      "Enquanto sua conta existir. Ao excluir a conta, tudo é apagado do banco na hora; cópias de segurança podem levar algumas semanas para vencer.",
      "Contagens de uso, sem ligação com seu nome, são apagadas depois de no máximo dois meses.",
    ],
  },
  {
    title: "O que você pode fazer",
    items: [
      "Baixar uma cópia dos seus dados e excluir a conta em Ajustes, a qualquer momento.",
      "Tirar o acesso à Steam deixando seu perfil privado por lá.",
    ],
  },
];

const LOCAL: { title: string; items: string[] }[] = [
  {
    title: "Onde ficam seus dados",
    items: [
      "Só neste PC, na pasta do programa. Não existe conta, servidor nosso nem cópia na internet.",
      "Guardamos seu identificador, nome e foto da Steam, seus jogos, horas e conquistas, e o que você marca aqui.",
      "O login acontece na página da Steam. O programa não vê sua senha e apaga a sessão da Steam assim que você entra.",
    ],
  },
  {
    title: "Com quem o programa fala",
    items: [
      "Com a Steam, para ler seu perfil público, as conquistas e as imagens. Ela recebe seu endereço de IP, como em qualquer visita.",
      "Com as lojas da Microsoft e da PlayStation, só para as imagens de fundo. A da Microsoft recebe o nome do jogo; as duas recebem seu endereço de IP.",
      "Com o GitHub, para saber se há versão nova.",
      "Com o seu celular, só pelo Wi-Fi de casa e só se você ligar isso em Ajustes.",
    ],
  },
  { title: "O que você pode fazer", items: ["Baixar uma cópia ou excluir tudo em Ajustes, a qualquer momento."] },
];

export default function PrivacyPage() {
  const { contactEmail, local } = env();
  return (
    <main className="mx-auto max-w-[44rem] px-4 pb-20 pt-[calc(1.5rem+var(--top))] sm:px-8">
      <Link href="/" aria-label="Platin.ai, início">
        <Logo />
      </Link>
      <div className="mt-6">
        <BackFace />
      </div>
      <h1 className="display mt-6 text-3xl">Política de privacidade</h1>
      <p className="mt-2 text-ink-2">Atualizada em 23 de dezembro de 2026. O Platin.ai é um projeto independente, sem vínculo com a Valve.</p>
      {(local ? LOCAL : PARTS).map((p) => (
        <section key={p.title} className="mt-10">
          <h2 className="display mb-4 text-xl">{p.title}</h2>
          <ul className="grid list-disc gap-2 pl-5 marker:text-ink-3">
            {p.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      ))}
      {!local && (
      <section className="mt-10">
        <h2 className="display mb-4 text-xl">Falar com o responsável</h2>
        <p>
          {contactEmail ? (
            <a className="underline decoration-edge underline-offset-4" href={`mailto:${contactEmail}`}>
              {contactEmail}
            </a>
          ) : (
            "O contato ainda não foi configurado neste servidor."
          )}
        </p>
      </section>
      )}
    </main>
  );
}

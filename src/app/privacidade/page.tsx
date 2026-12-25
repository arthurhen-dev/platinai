import type { Metadata } from "next";
import Link from "next/link";
import { BackFace } from "@/components/back-button";
import { Logo } from "@/components/logo";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Política de privacidade" };

const PARTS: { title: string; items: string[] }[] = [
  {
    title: "Dados armazenados",
    items: [
      "E-mail e senha. A senha é armazenada de forma criptografada.",
      "Dados da Steam: identificador, nome, foto, jogos, horas jogadas e conquistas com data.",
      "Dados de uso: jogo aberto, início e término de cada sessão.",
      "Registros do app: lista de jogos, conquista fixada, passos e metas.",
      "Endereço de entrega das notificações, quando ativadas.",
    ],
  },
  {
    title: "Finalidade",
    items: [
      "Exibir progresso e roteiros, sincronizar aparelhos e enviar notificações de conquistas.",
      "Os dados não são vendidos nem usados para anúncios ou perfis públicos.",
    ],
  },
  {
    title: "Compartilhamento",
    items: [
      "Supabase (banco de dados e contas) e a empresa que hospeda este servidor.",
      "Steam (jogos, conquistas e imagens), que recebe seu endereço de IP.",
      "Lojas da Microsoft e da PlayStation (imagens de fundo), que recebem seu endereço de IP.",
      "Serviço de notificação do navegador (Google, Apple, Mozilla ou Microsoft), quando as notificações estão ativadas.",
    ],
  },
  {
    title: "Prazo de armazenamento",
    items: [
      "Enquanto a conta existir. A exclusão remove os dados imediatamente; cópias de segurança expiram em algumas semanas.",
      "Contagens de uso anônimas são apagadas em até dois meses.",
    ],
  },
  {
    title: "Seus direitos",
    items: [
      "Baixar uma cópia dos dados ou excluir a conta em Ajustes, a qualquer momento.",
      "Revogar o acesso definindo o perfil da Steam como privado.",
    ],
  },
];

const LOCAL: { title: string; items: string[] }[] = [
  {
    title: "Armazenamento",
    items: [
      "Somente neste PC, na pasta do programa. Não há conta nem cópia na internet.",
      "São armazenados: identificador, nome e foto da Steam, jogos, horas, conquistas e os registros feitos no app.",
      "O login é feito na página da Steam. O programa não tem acesso à senha e encerra a sessão da Steam após a conexão.",
    ],
  },
  {
    title: "Serviços acessados",
    items: [
      "Steam: perfil público, conquistas e imagens. Recebe seu endereço de IP.",
      "Lojas da Microsoft e da PlayStation: imagens de fundo. A da Microsoft recebe o nome do jogo; ambas recebem seu endereço de IP.",
      "GitHub: verificação de novas versões.",
      "Seu celular: somente pela rede Wi-Fi local, quando ativado em Ajustes.",
    ],
  },
  { title: "Seus direitos", items: ["Baixar uma cópia ou excluir os dados em Ajustes, a qualquer momento."] },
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
      <p className="mt-2 text-ink-2">Atualizada em 25 de dezembro de 2026. O Platin.ai é um projeto independente, sem vínculo com a Valve.</p>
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
            "Contato não configurado neste servidor."
          )}
        </p>
      </section>
      )}
    </main>
  );
}

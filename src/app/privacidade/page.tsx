import type { Metadata } from "next";
import Link from "next/link";
import { BackFace } from "@/components/back-button";
import { LooseControls } from "@/components/console/loose-controls";
import { Logo } from "@/components/logo";
import { COMPUTER, MAC } from "@/lib/computador";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Política de privacidade" };

interface Part {
  title: string;
  /** Frase antes dos itens */
  lead?: string;
  items: string[];
}

/** Modo servidor: conta própria e banco de dados na internet. */
const SERVER: Part[] = [
  {
    title: "Dados coletados",
    items: [
      "Conta: e-mail e senha. A senha é armazenada de forma protegida e não pode ser lida.",
      "Perfil da Steam: identificador, nome e foto.",
      "Jogos: biblioteca, horas jogadas, sessões e conquistas.",
      "Registros feitos no app: lista, passos, metas e preferências.",
      "Notificações: endereço de entrega deste aparelho, quando ativadas.",
      "A senha da Steam não é coletada. O login é feito no site da Steam.",
    ],
  },
  {
    title: "Finalidade",
    items: [
      "Exibir progresso, roteiros e estatísticas, sincronizar aparelhos e enviar notificações de conquistas.",
      "Os dados não são vendidos nem usados para anúncios ou perfis públicos.",
    ],
  },
  {
    title: "Serviços externos",
    lead: "Os serviços abaixo recebem seu endereço de IP ou os dados indicados.",
    items: [
      "Supabase e provedor de hospedagem: contas e banco de dados.",
      "Steam: login, perfil público, jogos, conquistas e imagens.",
      "Microsoft e PlayStation: imagens de fundo.",
      "Google, Apple, Mozilla ou Microsoft: entrega de notificações, quando ativadas.",
    ],
  },
  {
    title: "Retenção e exclusão",
    items: [
      "Os dados são mantidos enquanto a conta existir.",
      "A exclusão da conta é imediata. Cópias de segurança expiram em algumas semanas.",
      "Contagens de uso anônimas são apagadas em até dois meses.",
      "Para baixar uma cópia ou excluir a conta, acesse Ajustes.",
    ],
  },
];

/** Programa de PC: tudo fica no computador da pessoa. */
const LOCAL: Part[] = [
  {
    title: "Dados utilizados",
    items: [
      "Perfil da Steam: identificador, nome e foto.",
      "Jogos: biblioteca, horas jogadas, sessões e conquistas.",
      "Registros feitos no app: lista, passos, metas e preferências.",
      "A senha da Steam não é coletada. O login é feito no site da Steam, e a sessão é removida do programa após a conexão.",
    ],
  },
  {
    title: "Finalidade",
    items: [
      "Exibir progresso, roteiros, estatísticas e notificações de conquistas.",
      "Nenhum dado é enviado ao desenvolvedor, vendido ou usado para anúncios.",
    ],
  },
  {
    title: "Armazenamento",
    items: [`Somente neste ${COMPUTER}, na pasta ${MAC ? "~/Library/Application Support/Platify" : "%APPDATA%\\Platify"}, com as imagens de fundo dos jogos.`, "Não há conta nem cópia na internet."],
  },
  {
    title: "Serviços externos",
    lead: "Os serviços abaixo recebem seu endereço de IP.",
    items: [
      "Steam: login, perfil público, jogos, conquistas e imagens.",
      "Microsoft: imagens de fundo. Recebe também o nome do jogo.",
      "PlayStation: imagens de fundo.",
      "GitHub: verificação e download de novas versões.",
      "Discord: recebe o jogo atual e as conquistas e os exibe no seu perfil. Para desativar, acesse Ajustes > Discord.",
    ],
  },
  {
    title: "Acesso pelo celular",
    items: [
      "Opcional e desativado por padrão. Usa somente a rede Wi-Fi local.",
      "A conexão não é criptografada. Use somente em redes confiáveis.",
    ],
  },
  {
    title: "Retenção e exclusão",
    items: [
      `Os dados permanecem no ${COMPUTER} até a exclusão.`,
      "Para baixar uma cópia ou excluir os dados, acesse Ajustes > Privacidade.",
      "A desinstalação não remove os dados. Exclua-os em Ajustes antes de desinstalar.",
    ],
  },
];

export default function PrivacyPage() {
  const { contactEmail, local } = env();
  return (
    <main className="mx-auto max-w-[44rem] px-4 pb-20 pt-[calc(1.5rem+var(--top))] sm:px-8">
      <LooseControls />
      <Link href="/" aria-label="Platin.ai, início">
        <Logo />
      </Link>
      <div className="mt-8">
        <BackFace />
      </div>
      <h1 className="display mt-6 text-3xl">Política de privacidade</h1>
      <p className="mt-2 text-ink-2">Última atualização: 31 de dezembro de 2026</p>
      <p className="mt-6">O Platin.ai é um projeto independente, sem vínculo com a Valve.</p>
      {(local ? LOCAL : SERVER).map((p) => (
        <section key={p.title} className="mt-12">
          <h2 className="display mb-4 text-xl">{p.title}</h2>
          {p.lead && <p className="mb-3">{p.lead}</p>}
          <ul className="grid list-disc gap-2 pl-5 marker:text-ink-3">
            {p.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      ))}
      {!local && (
      <section className="mt-12">
        <h2 className="display mb-4 text-xl">Contato</h2>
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

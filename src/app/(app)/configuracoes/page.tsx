import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { WithIndex } from "@/components/desk/index-nav";
import { PadPicker } from "@/components/pad-picker";
import { PageHeader, SettingsRow } from "@/components/page";
import { PrivacyNotice } from "@/components/privacy-notice";
import { PhoneLink } from "@/components/phone-link";
import { PushToggle } from "@/components/push-toggle";
import { InstallApp } from "@/components/pwa";
import { DeleteAccount, FullSync, GameList, LeaveButton, LeaveEverywhere, PreferencesForm } from "@/components/settings";
import { DiscordSettings, OverlaySettings, ProgramSection } from "@/components/program-settings";
import { SteamLogo } from "@/components/steam-logo";
import { MotionToggle, ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { PAD_COOKIE, parsePad } from "@/lib/controle";
import { env, localMode } from "@/lib/env";
import { ago } from "@/lib/format";
import { requireRepo } from "@/lib/session";
import { MOTION_COOKIE, parseTheme, THEME_COOKIE } from "@/lib/theme";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Ajustes" };

/** Botões, um embaixo do outro. */
const stack = "grid justify-items-start gap-3";
/** Parte sem linhas: o mesmo painel das outras. */
const box = "group-box p-5 sm:p-6";

export default async function SettingsPage() {
  const repo = await requireRepo();
  const [profile, prefs, store] = await Promise.all([repo.profile(), repo.preferences(), cookies()]);
  const demo = repo.mode === "demo";
  const { overlayUrl, vapid } = env();
  const local = localMode() !== null;
  return (
    <div>
      <PageHeader title="Ajustes" />
      {/* Pedido do usuário: tudo em uma coluna só, na vertical. Programa fica sempre no fim. */}
      <WithIndex>
      <div data-ajustes className="grid gap-12">
        <SettingsRow title="Aparência">
          <ThemePicker initial={parseTheme(store.get(THEME_COOKIE)?.value)} />
          <MotionToggle initial={store.get(MOTION_COOKIE)?.value !== "nao"} />
        </SettingsRow>

        <SettingsRow title="Preferências">
          <PreferencesForm prefs={prefs} />
        </SettingsRow>

        {!demo && (
          <SettingsRow title="Steam" icon={<SteamLogo className="size-7 shrink-0" />}>
            <div className={box}>
            <div className="flex items-center gap-4">
              <Avatar name={profile.name} url={profile.avatarUrl} className="size-12 text-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{profile.name}</p>
                <p className="nums mt-1 text-sm text-ink-2">Última atualização: {ago(profile.achievementsSyncedAt)}</p>
              </div>
            </div>
            {profile.libraryPublic === false && <PrivacyNotice className="mt-6" />}
            <div className={cn(stack, "mt-5 border-t border-line pt-5")}>
              <FullSync />
              {local && <GameList />}
            </div>
            </div>
          </SettingsRow>
        )}

        <OverlaySettings />
        <DiscordSettings />

        <SettingsRow title="Controle" className="max-lg:hidden">
          <PadPicker initial={parsePad(store.get(PAD_COOKIE)?.value)} />
        </SettingsRow>

        {!local && (
          <>
            <SettingsRow title="Notificações">
              {demo ? <p className="text-ink-2">A demonstração não envia notificações.</p> : <PushToggle publicKey={vapid?.publicKey ?? null} />}
            </SettingsRow>

            <SettingsRow title="Conta">
              {demo ? (
                <div className={stack}>
                  <p className="text-ink-2">Modo de demonstração. É necessário configurar o servidor para criar contas.</p>
                  <LeaveButton demo />
                </div>
              ) : (
                <>
                  <p className="break-all font-medium">{profile.email}</p>
                  <div className={cn(stack, "mt-4")}>
                    <Button asChild>
                      <Link href="/esqueci-senha">Alterar senha</Link>
                    </Button>
                    <LeaveButton demo={false} />
                    <LeaveEverywhere />
                  </div>
                </>
              )}
            </SettingsRow>
          </>
        )}

        <SettingsRow title="Celular">
          {local ? (
            <PhoneLink />
          ) : (
            <>
              <p className="mb-4 text-ink-2">Adicione à tela inicial</p>
              <InstallApp />
            </>
          )}
        </SettingsRow>

        {overlayUrl && (
          <SettingsRow title="Programa de PC">
            <Button asChild>
              <a href={overlayUrl}>Baixar para Windows</a>
            </Button>
          </SettingsRow>
        )}

        <SettingsRow title="Privacidade">
          <div className={cn(stack, box)}>
            {!demo && (
              <Button asChild>
                <a href="/api/dados" download>
                  Baixar dados
                </a>
              </Button>
            )}
            <DeleteAccount local={local} />
            <Link href="/privacidade" className="mt-2 text-sm text-ink-2 underline decoration-edge underline-offset-4 hover:decoration-ink">
              Política de privacidade
            </Link>
          </div>
        </SettingsRow>

        <ProgramSection />
      </div>
      </WithIndex>
    </div>
  );
}

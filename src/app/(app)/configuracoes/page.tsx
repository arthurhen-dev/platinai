import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { PadPicker } from "@/components/pad-picker";
import { PageHeader, SettingsRow } from "@/components/page";
import { PrivacyNotice } from "@/components/privacy-notice";
import { PhoneLink } from "@/components/phone-link";
import { PushToggle } from "@/components/push-toggle";
import { InstallApp } from "@/components/pwa";
import { DeleteAccount, FullSync, GameList, LeaveButton, LeaveEverywhere, PreferencesForm } from "@/components/settings";
import { OverlaySettings, ProgramSection } from "@/components/program-settings";
import { SteamLogo } from "@/components/steam-logo";
import { MotionToggle, ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { PAD_COOKIE, parsePad } from "@/lib/controle";
import { env, localMode } from "@/lib/env";
import { ago } from "@/lib/format";
import { requireRepo } from "@/lib/session";
import { MOTION_COOKIE, parseTheme, THEME_COOKIE } from "@/lib/theme";

export const metadata: Metadata = { title: "Ajustes" };

export default async function SettingsPage() {
  const repo = await requireRepo();
  const [profile, prefs, store] = await Promise.all([repo.profile(), repo.preferences(), cookies()]);
  const demo = repo.mode === "demo";
  const { overlayUrl, vapid } = env();
  const local = localMode() !== null;
  return (
    <div>
      <PageHeader title="Ajustes" />
      <SettingsRow title="Aparência">
        <ThemePicker initial={parseTheme(store.get(THEME_COOKIE)?.value)} />
        <MotionToggle initial={store.get(MOTION_COOKIE)?.value !== "nao"} />
      </SettingsRow>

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
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-[48ch] text-ink-2">Você está na demonstração. Para criar contas, configure o Supabase e a chave da Steam no servidor, como explica o README.</p>
            <LeaveButton demo />
          </div>
        ) : (
          <>
            <p className="break-all font-medium">{profile.email}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/esqueci-senha">Trocar senha</Link>
              </Button>
              <LeaveButton demo={false} />
              <LeaveEverywhere />
            </div>
          </>
        )}
      </SettingsRow>
        </>
      )}

      {!demo && (
        <SettingsRow title="Steam" icon={<SteamLogo className="size-7 shrink-0" />}>
          <div className="flex items-center gap-4">
            <Avatar name={profile.name} url={profile.avatarUrl} className="size-12 text-lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{profile.name}</p>
              <p className="nums text-sm text-ink-2">
                Atualizado {ago(profile.achievementsSyncedAt)}.
              </p>
            </div>
          </div>
          {profile.libraryPublic === false && <PrivacyNotice className="mt-5" />}
          <div className="mt-5 flex flex-wrap gap-2">
            <FullSync />
            {local && <GameList />}
          </div>
          <p className="mt-2 text-sm text-ink-2">Busca tudo de novo na Steam.</p>
        </SettingsRow>
      )}

      <SettingsRow title="Preferências">
        <PreferencesForm prefs={prefs} />
      </SettingsRow>

      <SettingsRow title="Celular">
        {local ? (
          <PhoneLink />
        ) : (
          <>
            <p className="mb-4 text-ink-2">Instale na tela inicial.</p>
            <InstallApp />
          </>
        )}
      </SettingsRow>

      <OverlaySettings />
      {overlayUrl && (
        <SettingsRow title="Programa de PC">
          <Button asChild>
            <a href={overlayUrl}>Baixar para Windows</a>
          </Button>
        </SettingsRow>
      )}

      <SettingsRow title="Privacidade">
        {!demo && (
          <div className="mb-6">
            <Button asChild>
              <a href="/api/dados" download>
                Baixar meus dados
              </a>
            </Button>
            <p className="mt-2 text-sm text-ink-2">
              <Link href="/privacidade" className="underline decoration-edge underline-offset-4 hover:decoration-ink">
                Política de privacidade
              </Link>
            </p>
          </div>
        )}
        <DeleteAccount demo={demo} local={local} />
      </SettingsRow>

      <ProgramSection />
    </div>
  );
}

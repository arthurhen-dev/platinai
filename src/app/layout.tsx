import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Toaster } from "sonner";
import { ServiceWorker } from "@/components/pwa";
import { WindowBar } from "@/components/window-bar";
import { MOTION_COOKIE, parseTheme, THEME_BG, THEME_COOKIE } from "@/lib/theme";
import { inWindow } from "@/lib/window";
import "./globals.css";
import "./vapor.css";
import "./estacao.css";

export const metadata: Metadata = {
  title: { default: "Platin.ai", template: "%s | Platin.ai" },
  description: "Acompanhe suas conquistas da Steam e siga o roteiro até a platina.",
  applicationName: "Platin.ai",
  appleWebApp: { capable: true, title: "Platin.ai", statusBarStyle: "black-translucent" },
};

const readTheme = async () => parseTheme((await cookies()).get(THEME_COOKIE)?.value);

export async function generateViewport(): Promise<Viewport> {
  const theme = await readTheme();
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor:
      theme === "system"
        ? [
            { media: "(prefers-color-scheme: light)", color: THEME_BG.light },
            { media: "(prefers-color-scheme: dark)", color: THEME_BG.dark },
          ]
        : THEME_BG[theme],
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const choice = (await cookies()).get(MOTION_COOKIE)?.value;
  // No programa de PC quem manda é a chave de Ajustes. Muita gente desliga os efeitos do Windows para ganhar
  // desempenho, e isso parava as animações daqui sem avisar. No navegador e no celular, vale o aparelho até a pessoa escolher.
  const agent = (await headers()).get("user-agent") ?? "";
  const program = /\bElectron\//.test(agent);
  const framed = await inWindow();
  const motion = choice === "nao" ? "off" : choice === "sim" || program ? "on" : undefined;
  return (
    <html lang="pt-BR" data-theme={await readTheme()} data-motion={motion} data-janela={framed ? "" : undefined}>
      <body>
        {children}
        <Toaster
          position="top-center"
          offset="calc(1rem + var(--top) + var(--barra, 0px) + env(safe-area-inset-top))"
          mobileOffset={{ top: "calc(4rem + env(safe-area-inset-top))" }}
          toastOptions={{
            style: { background: "var(--color-pop)", border: "1px solid var(--color-edge)", color: "var(--color-ink)", fontFamily: "inherit", fontSize: "0.875rem", borderRadius: "var(--radius-md)" },
            actionButtonStyle: { background: "var(--color-cta)", color: "var(--color-on-cta)", height: "2rem", padding: "0 0.875rem", fontSize: "0.875rem", fontWeight: 600, borderRadius: "var(--radius-control)" },
          }}
        />
        <ServiceWorker />
        {framed && <WindowBar />}
      </body>
    </html>
  );
}

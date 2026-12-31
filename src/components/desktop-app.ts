export interface Update {
  version: string;
  notes: string[];
  /** Quanto já baixou. null quando está pronta para instalar. */
  percent: number | null;
  /** A pessoa já mandou atualizar: instala sozinha quando o download terminar */
  asked: boolean;
  /** O download caiu. O programa tenta de novo sozinho. */
  failed: boolean;
}
export interface WindowState {
  maximized: boolean;
  fullscreen: boolean;
}

declare global {
  interface PhoneState {
    on: boolean;
    address?: string;
    link?: string;
    code?: string;
    error?: string;
  }
  interface Window {
    /** Exposto só na janela principal do programa de PC (desktop/src/preload-app.cjs) */
    platifyApp?: {
      /** O programa está em um Mac */
      mac?: boolean;
      phone(): Promise<PhoneState>;
      setPhone(action: "on" | "off" | "renew"): Promise<PhoneState>;
      settings(): void;
      /** Escolher na tela o lugar e o tamanho da conquista fixada. */
      place?(): void;
      update(): Promise<Update | null>;
      onUpdate(callback: (update: Update | null) => void): () => void;
      /** `waiting`: ainda está baixando, e a instalação começa sozinha no fim. */
      install(): Promise<{ error?: string; waiting?: boolean }>;
      /** Procura versão nova agora. `reached` é falso quando não deu para falar com o GitHub. */
      check(): Promise<{ update: Update | null; reached: boolean } | null>;
      program(): Promise<{ version: string; openAtLogin: boolean; toasts?: boolean; /** Vazio quando o programa não tem esta parte */ discord?: boolean; shortcuts?: { toggle: string; pin: string; step: string } } | null>;
      openAtLogin(on: boolean): Promise<boolean | null>;
      /** Liga ou desliga o aviso de conquista. Devolve como ficou. */
      toasts(on: boolean): Promise<boolean | null>;
      /** Liga ou desliga o jogo e as conquistas no perfil do Discord. Devolve como ficou. */
      discord?(on: boolean): Promise<boolean | null>;
      windowState(): Promise<WindowState | null>;
      onWindow(callback: (state: WindowState) => void): () => void;
      minimize(): void;
      maximize(): void;
      close(): void;
      /** Entra e sai da tela cheia, como o F11 */
      fullscreen(): void;
      /** Abre o jogo pela Steam */
      play(appId: number): Promise<{ error?: string } | null>;
      /** Versões que a pessoa ainda não viu, contando a partir da última. Vazio quando não há novidade para mostrar. */
      news(): Promise<{ from: string | null; to: string } | null>;
      newsSeen(): void;
    };
  }
}

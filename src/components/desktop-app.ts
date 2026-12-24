export interface Update {
  version: string;
  notes: string[];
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
      phone(): Promise<PhoneState>;
      setPhone(action: "on" | "off" | "renew"): Promise<PhoneState>;
      settings(): void;
      update(): Promise<Update | null>;
      onUpdate(callback: (update: Update) => void): () => void;
      install(): Promise<{ error?: string }>;
      /** Procura versão nova agora. `reached` é falso quando não deu para falar com o GitHub. */
      check(): Promise<{ update: Update | null; reached: boolean } | null>;
      program(): Promise<{ version: string; openAtLogin: boolean } | null>;
      openAtLogin(on: boolean): Promise<boolean | null>;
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

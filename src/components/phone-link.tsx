"use client";

import qrcode from "qrcode-generator";
import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";

const never = () => () => {};

/** Liga o celular a este PC pelo Wi-Fi de casa. Só o programa pode ligar e desligar. */
export function PhoneLink() {
  const inside = useSyncExternalStore(never, () => Boolean(window.platifyApp?.phone), () => null);
  const [phone, setPhone] = useState<PhoneState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (inside) void window.platifyApp!.phone().then(setPhone);
  }, [inside]);

  if (inside === null) return null;
  if (!inside)
    return (
      <>
        <p className="text-ink-2">Celular conectado. Requer a mesma rede Wi-Fi e o Platin.ai aberto no PC.</p>
        {/* No navegador do Android. Dentro do aplicativo, o endereço do navegador traz "wv". */}
        {/Android/.test(navigator.userAgent) && !/; wv\)/.test(navigator.userAgent) && <GetApp className="mt-4" />}
      </>
    );
  const change = async (action: "on" | "off" | "renew") => {
    setBusy(true);
    setPhone(await window.platifyApp!.setPhone(action));
    setBusy(false);
  };
  return (
    <>
      <div className="group-box flex items-center justify-between gap-6 px-4 py-3.5">
        <label htmlFor="celular" className="min-w-0">
          Usar no celular
          <span className="block text-sm text-ink-2">Requer a mesma rede Wi-Fi e o Platin.ai aberto neste PC.</span>
        </label>
        <Switch id="celular" checked={Boolean(phone?.on)} disabled={busy || !phone} onCheckedChange={(v) => void change(v ? "on" : "off")} />
      </div>
      {phone?.error && <p className="mt-3 text-sm text-rose">{phone.error}</p>}
      {phone?.on && phone.address && (
        <div className="mt-6 flex flex-wrap items-center gap-6">
          <Code text={phone.link!} />
          <div className="min-w-0 flex-1 basis-64">
            <p>Aponte a câmera do celular para o código. O Platin.ai será aberto no navegador.</p>
            <p className="mt-5 font-medium">Aplicativo para Android</p>
            <dl className="nums mt-2 grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1">
              <dt className="text-sm text-ink-2">Endereço</dt>
              <dd className="break-all font-semibold">{phone.address}</dd>
              <dt className="text-sm text-ink-2">Código</dt>
              <dd className="text-2xl font-semibold tracking-widest">{phone.code!.replace(/(\d{4})(\d{4})/, "$1 $2")}</dd>
            </dl>
            <p className="mt-3 text-sm text-ink-2">Se o Windows solicitar, permita o acesso em redes privadas.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <GetApp />
              <Button
                disabled={busy}
                onClick={() => void change("renew").then(() => toast.success("Celulares desconectados. Use o novo código para conectar novamente."))}
              >
                Desconectar celulares
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** O mesmo arquivo que acompanha cada versão publicada. */
function GetApp({ className }: { className?: string }) {
  return (
    <Button asChild className={className}>
      <a href="https://github.com/arthurhen-dev/platinai/releases/latest/download/Platin.apk" target="_blank" rel="noreferrer">
        Baixar para Android
      </a>
    </Button>
  );
}

function Code({ text }: { text: string }) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return (
    <svg viewBox={`-3 -3 ${n + 6} ${n + 6}`} className="size-44 shrink-0 rounded-md bg-white" role="img" aria-label="Código para o celular" shapeRendering="crispEdges">
      <path d={d} fill="#000" />
    </svg>
  );
}

"use client";

import qrcode from "qrcode-generator";
import { useEffect, useState, useSyncExternalStore } from "react";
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
  if (!inside) return <p className="text-ink-2">Este celular está ligado ao seu PC. Ele funciona no mesmo Wi-Fi, com o Platin.aí aberto no computador.</p>;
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
          <span className="block text-sm text-ink-2">Conecte no mesmo Wi-Fi. Não desligue este computador durante o processo.</span>
        </label>
        <Switch id="celular" checked={Boolean(phone?.on)} disabled={busy || !phone} onCheckedChange={(v) => void change(v ? "on" : "off")} />
      </div>
      {phone?.error && <p className="mt-3 text-sm text-rose">{phone.error}</p>}
      {phone?.on && phone.address && (
        <div className="mt-5 flex flex-wrap items-center gap-6">
          <Code text={phone.link!} />
          <div className="min-w-0 flex-1 basis-64">
            <p>Aponte a câmera do celular para o código.</p>
            <p className="mt-3 text-sm text-ink-2">Ou abra o app e digite:</p>
            <p className="nums mt-1 break-all font-semibold">{phone.address}</p>
            <p className="nums text-2xl font-semibold tracking-widest">{phone.code!.replace(/(\d{4})(\d{4})/, "$1 $2")}</p>
            <p className="mt-3 text-sm text-ink-2">Se o Windows perguntar, permita em redes privadas.</p>
            <Button className="mt-4" disabled={busy} onClick={() => void change("renew")}>
              Desconectar celulares
            </Button>
          </div>
        </div>
      )}
    </>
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

"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/** Logo depois de conectar a Steam pela primeira vez, uma vez só: como abrir o overlay. */
export function OverlayTip() {
  useEffect(() => {
    // Recarregar a página não repete o aviso.
    history.replaceState(history.state, "", location.pathname);
    void window.platifyApp?.program().then((p) => p && toast.success(`Steam conectada. Pressione ${p.shortcuts?.toggle ?? "Shift+F1"} durante o jogo para abrir o overlay.`, { id: "overlay", duration: 12_000 }));
  }, []);
  return null;
}

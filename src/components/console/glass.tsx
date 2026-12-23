"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const BEZEL = 28;

/**
 * Mapa da lente: na borda, cada ponto busca a imagem mais para dentro, como em um vidro grosso e curvo.
 * Vermelho guarda o desvio horizontal e verde o vertical; 128 é "sem desvio".
 */
function lens(w: number, h: number, radius: number): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r);
      const qy = Math.abs(py) - (h / 2 - r);
      const inside = r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
      // Direção para fora no ponto da borda mais próximo.
      let nx = 0;
      let ny = 0;
      if (qx > 0 && qy > 0) {
        const n = Math.hypot(qx, qy) || 1;
        nx = (qx / n) * Math.sign(px);
        ny = (qy / n) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);
      const t = Math.min(1, Math.max(0, inside / BEZEL));
      const bend = 1 - Math.sqrt(1 - (1 - t) ** 2);
      const i = (y * w + x) * 4;
      image.data[i] = 128 - 127 * nx * bend;
      image.data[i + 1] = 128 - 127 * ny * bend;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/** Vidro líquido: entorta o fundo nas bordas. Só o Chromium (o programa de PC) faz isso; nos outros, vira vidro fosco. */
export function Glass({ className, radius = 999, children }: { className?: string; radius?: number; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const id = `lente-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || !/Chrome\//.test(navigator.userAgent) || matchMedia("(prefers-reduced-transparency: reduce)").matches) return;
    const observer = new ResizeObserver(() => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      const url = lens(w, h, radius);
      if (url) setMap({ url, w, h });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [radius]);
  return (
    <div ref={box} className={cn("glass", className)} style={{ borderRadius: radius, ...(map && { backdropFilter: `url(#${id})` }) }}>
      {map && (
        <svg aria-hidden="true" width="0" height="0" className="absolute">
          <filter id={id} x="0" y="0" width={map.w} height={map.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="soft" />
            <feImage href={map.url} x="0" y="0" width={map.w} height={map.h} preserveAspectRatio="none" result="map" />
            {/* Cada cor dobra um pouco diferente, como em um prisma: é o que dá o fio colorido na borda. */}
            {[
              { scale: 104, keep: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", id: "r" },
              { scale: 94, keep: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", id: "g" },
              { scale: 84, keep: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0", id: "b" },
            ].map((c) => (
              <Fragment key={c.id}>
                <feDisplacementMap in="soft" in2="map" scale={c.scale} xChannelSelector="R" yChannelSelector="G" />
                <feColorMatrix type="matrix" values={c.keep} result={c.id} />
              </Fragment>
            ))}
            <feBlend in="r" in2="g" mode="screen" result="rg" />
            <feBlend in="rg" in2="b" mode="screen" />
            <feColorMatrix type="saturate" values="1.5" />
          </filter>
        </svg>
      )}
      {children}
    </div>
  );
}

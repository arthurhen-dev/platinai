import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/painel", // o programa de PC reconhece o servidor por este id (desktop/src/server.cjs)
    name: "Platin.ai",
    short_name: "Platin.ai",
    description: "Guias e progresso das suas conquistas da Steam.",
    lang: "pt-BR",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    background_color: "#150f24",
    theme_color: "#150f24",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Lista", url: "/jornada" },
    ],
  };
}

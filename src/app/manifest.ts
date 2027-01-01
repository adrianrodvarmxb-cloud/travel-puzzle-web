import type { MetadataRoute } from "next";
import { SITE_META } from "@/seo/lib/meta";

// REQ-12517: manifiesto para instalar el sitio como app (Next lo sirve en /manifest.webmanifest y lo enlaza solo).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_META.name,
    short_name: SITE_META.name,
    description: SITE_META.searchDescription,
    lang: "es-MX",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0A1330",
    icons: [
      { src: "/brand/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/app-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

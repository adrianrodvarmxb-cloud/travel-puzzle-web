import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { securityHeaderRules } from "./src/ops/lib/security-headers";
import { seoRedirectRules } from "./src/seo/lib/redirects";

// En `next dev` expone los bindings de Cloudflare (D1, vars) vía getCloudflareContext.
// Sin bindings remotos en local (la IA de Cloudflare solo corre en producción).
initOpenNextCloudflareForDev({ remoteBindings: false });

const nextConfig: NextConfig = {
  // Prisma trae una versión específica para Workers; así entra completa al build (guía de OpenNext).
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  // REQ-11004: encabezados de seguridad en todas las rutas (HTML y /api).
  async headers() {
    return securityHeaderRules();
  },
  // REQ-11098: /sitemap.xml → 301 a /sitemap-index.xml.
  async redirects() {
    return seoRedirectRules();
  },
  images: {
    // Las fotos ya vienen optimizadas de Freetour; en Workers no usamos el optimizador de Next.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'www.freetour.com',
      },
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
      },
    ],
  },
};

export default nextConfig;

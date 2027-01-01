import type { Metadata } from "next";
import { JsonLd } from "@/components/destinations/JsonLd";
import { siteOrganizationLd } from "@/seo/lib/listing-ld";
import { siteEntityGraph } from "@/seo/lib/entidad";
import { contactFromEnv } from "@/booking/tour-summary";
import localFont from "next/font/local";
import { SessionProvider } from "next-auth/react";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
// REQ-10869: el servidor elige el diccionario; el navegador solo recibe el del idioma de la URL.
import { translations } from "@/lib/translations";
import { SITE_META, OG_IMAGES } from "@/seo/lib/meta";
import { TITLE_TEMPLATE } from "@/seo/lib/titles";
import { AffiliateDrive } from "@/components/affiliates/AffiliateDrive";
import { driveConfig } from "@/affiliates/lib/drive";
import { FeatureFlagsProvider } from "@/components/providers/FeatureFlags";
import { footerGuideLinksByLang } from "@/destinations/guias";
import { isPrimeraPiezaEnabled } from "@/tours/lib/menu";
import { isTransfersVisible } from "@/transfers/lib/widget";
import { visibilityFromEnv } from "@/trips/lib/visibility";
import { sitePagesFromEnv } from "@/site/lib/pages";
import { blogEnv, loadVisiblePosts } from "@/blog/load";
import { blogNavVisible } from "@/blog/lib/registry";
import { isHomeCarouselsEnabled } from "@/home/lib/flags";
import { ClientErrorListener } from "@/components/common/ClientErrorListener";
import { localeUrlsEnabled } from "@/i18n/lib/flags";
import { htmlLang } from "@/i18n/lib/locales";
import { routeLanguageState } from "@/i18n/server";
import { CookiesBanner } from "@/components/legal/CookiesBanner";
import { Analitica } from "@/components/analitica/Analitica";
import { isCookiesPolicyEnabled } from "@/legal/lib/cookies";
import { SectionBoundary } from "@/components/common/SectionBoundary";
import { marcaOrgFields } from "@/about/lib/marca"; // REQ-11611
import { MilaSitio } from "@/components/reserva/MilaSitio"; // REQ-12512
import { milaSitioModo } from "@/booking/lib/mila-sitio-reglas";
import { cartFlags } from "@/cart/lib/flags"; // REQ-11609
import { AvisoInstalar } from "@/components/pwa/AvisoInstalar"; // REQ-12518

// REQ-1560: fuentes auto-hospedadas (antes @import de Google Fonts que bloqueaba el render).
// REQ-1616 (INC-012): los archivos viven en src/app/fonts (OFL, de Fontsource) para que el build
// no dependa de descargar de Google, que fallaba de forma intermitente en CI.
// Solo Poppins (texto del cuerpo) se precarga; Geist casi no se usa y ya no se precarga.
const geistSans = localFont({
  variable: "--font-geist-sans",
  src: [
    { path: "./fonts/geist-sans/geist-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/geist-sans/geist-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/geist-sans/geist-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/geist-sans/geist-sans-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

const geistMono = localFont({
  variable: "--font-geist-mono",
  src: [
    { path: "./fonts/geist-mono/geist-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

const poppins = localFont({
  variable: "--font-poppins-nf",
  src: [
    // REQ-11308: el peso 300 no lo usa ningún estilo del sitio y se precargaba (8 KB) junto a la foto LCP.
    // Oculto de forma reversible (next/font exige literales): para volver, descomentar la línea de abajo.
    // { path: "./fonts/poppins/poppins-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./fonts/poppins/poppins-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/poppins/poppins-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/poppins/poppins-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/poppins/poppins-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  preload: false, // REQ-11603: la principal ahora es Urbanist; Poppins queda de respaldo
});

// REQ-11603: fuente de marca. Lufga (guía de Adri) es de pago; Urbanist (OFL) la sustituye hasta tener sus woff2 con licencia.
// REQ-11604: eslogan de marca «Armamos tu viaje» en Caveat (OFL), un solo peso y sin precarga: no es el LCP.
const caveat = localFont({
  variable: "--font-caveat",
  src: [{ path: "./fonts/caveat/caveat-latin-600-normal.woff2", weight: "600", style: "normal" }],
  display: "swap",
  preload: false,
});

const urbanist = localFont({
  variable: "--font-urbanist",
  // REQ-11745: un solo archivo variable (28 KB) en vez de cinco pesos precargados (60 KB). Los sueltos quedan en la carpeta.
  src: [
    { path: "./fonts/urbanist/urbanist-latin-wght-normal.woff2", weight: "200 700", style: "normal" },
  ],
  display: "swap",
  preload: true,
});

const spaceGrotesk = localFont({
  variable: "--font-space-grotesk",
  src: [
    { path: "./fonts/space-grotesk/space-grotesk-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/space-grotesk/space-grotesk-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/space-grotesk/space-grotesk-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

const jetbrainsMono = localFont({
  variable: "--font-jetbrains-mono",
  src: [
    { path: "./fonts/jetbrains-mono/jetbrains-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/jetbrains-mono/jetbrains-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  display: "swap",
  preload: false,
});

// Vista previa al compartir (WhatsApp, Facebook, LinkedIn, X) e íconos: ver src/seo/lib/meta.ts
export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "https://travelpuzzle.com.mx"),
  title: { default: SITE_META.searchTitle /* REQ-11581 */, template: TITLE_TEMPLATE /* REQ-11273: «Sección | Travel Puzzle» (LEGACY_TITLE_TEMPLATE = «·») */ },
  description: SITE_META.searchDescription /* REQ-11581 */,
  applicationName: SITE_META.name,
  openGraph: {
    type: "website",
    siteName: SITE_META.name,
    locale: "es_MX",
    title: SITE_META.title,
    description: SITE_META.description,
    images: OG_IMAGES,
  },
  twitter: { card: "summary_large_image", title: SITE_META.title, description: SITE_META.description, images: [SITE_META.image] },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // REQ-027: afiliados (Travelpayouts) apagados por defecto y solo en rutas elegidas.
  const drive = driveConfig(process.env as Record<string, string | undefined>);
  // REQ-241, REQ-257: «Blog» en el pie solo con BLOG_ENABLED y al menos 3 artículos visibles.
  const env = process.env as Record<string, string | undefined>;
  const be = blogEnv(env);
  const pages = { ...sitePagesFromEnv(env), blog: blogNavVisible(be.enabled, loadVisiblePosts(be)) };
  // REQ-654 (Gate 3): con LOCALE_URLS_ENABLED, el idioma de la URL llega al cliente. Apagada no se leen encabezados
  // (las páginas estáticas siguen estáticas) y el provider arranca como hoy.
  const route = localeUrlsEnabled(env) ? await routeLanguageState() : null;
  return (
    // REQ-664: <html lang> del idioma de la URL en las rutas en alcance; en lo demás (y sin la bandera), español como hoy.
    // REQ-1560: las variables de fuente van en <html> porque --tp-font-primary y @theme se resuelven en :root.
    <html lang={htmlLang(route)} className={`${geistSans.variable} ${geistMono.variable} ${poppins.variable} ${urbanist.variable} ${caveat.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body
        className="antialiased"
        suppressHydrationWarning
      >
        {/* REQ-11031: Organization con @id compartido en todas las páginas */}
        {/* REQ-11270: una sola vez por página, con founder, contactPoint y los nodos Person a los que apuntan los autores */}
        <JsonLd data={siteEntityGraph({ ...siteOrganizationLd(process.env.SITE_URL || "https://travelpuzzle.com.mx", contactFromEnv(env).socials, { whatsapp: contactFromEnv(env).whatsapp, email: env.EMAIL_REPLY_TO }), ...marcaOrgFields() /* REQ-11611 */ }, process.env.SITE_URL || "https://travelpuzzle.com.mx")} />
        {/* REQ-221: errores del navegador a los logs del Worker (client-error) */}
        <ClientErrorListener />
        <SessionProvider>
          <AppProviders language={route?.lang} locked={route?.locked ?? false} dictionary={route?.locked && route.lang !== "es" ? translations[route.lang] : undefined}>
            {/* REQ-11979: primero en el orden de Tab. REQ-10788: banner informativo de cookies (§B del dictamen) tras COOKIES_POLICY_ENABLED; si falla, se oculta solo. */}
            <SectionBoundary name="cookies-banner"><CookiesBanner enabled={isCookiesPolicyEnabled(env.COOKIES_POLICY_ENABLED)} /></SectionBoundary>
            <FeatureFlagsProvider flags={{ transfers: isTransfersVisible(process.env.TRANSFERS_ENABLED), ownTrips: visibilityFromEnv(process.env as Record<string, string | undefined>).own, primeraPieza: isPrimeraPiezaEnabled(process.env.PRIMERA_PIEZA_ENABLED), dayTrips: isHomeCarouselsEnabled(process.env.CARRUSELES_HOME_ENABLED), pages, year: new Date().getFullYear(), guideLinks: isPrimeraPiezaEnabled(process.env.PRIMERA_PIEZA_ENABLED) ? footerGuideLinksByLang() : undefined, armaTuViaje: cartFlags(env).enabled /* REQ-11609 */ }}>
              {children}
            </FeatureFlagsProvider>
            {/* REQ-12512: Mila en todas las secciones (MILA_SITIO_ON); si falla, se oculta sola. */}
            <SectionBoundary name="mila-sitio"><MilaSitio modo={milaSitioModo(env)} /></SectionBoundary>
            {drive.enabled && <AffiliateDrive config={drive} />}
            {/* REQ-11313: Google Analytics 4 solo si el visitante pulsa «Aceptar» y solo en producción; si falla, se oculta solo. */}
            <SectionBoundary name="analitica"><Analitica enabled={isCookiesPolicyEnabled(env.COOKIES_POLICY_ENABLED)} /></SectionBoundary>
            <SectionBoundary name="instalar-app"><AvisoInstalar /></SectionBoundary>
          </AppProviders>
        </SessionProvider>
      </body>
    </html>
  );
}

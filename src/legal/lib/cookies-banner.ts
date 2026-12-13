/**
 * REQ-10788 / REQ-11313: textos del aviso de cookies (§B y aviso con consentimiento), es/en. Puro.
 * REQ-11395: separados de cookies.ts (que trae los textos completos de la política) para que solo los baje la vista del
 * aviso, y solo cuando se va a ver. cookies.ts los reexporta.
 */
export interface TextoBanner { texto: string; entendido: string; verPolitica: string }

// REQ-10788: §B del dictamen, tal cual.
export const BANNER_COOKIES: Record<"es" | "en", TextoBanner> = {
  es: {
    texto: "Usamos cookies estrictamente necesarias para que el sitio funcione (idioma, carrito y sesión). No usamos cookies analíticas ni publicitarias propias; los enlaces a socios externos aplican sus propias políticas al abrirse.",
    entendido: "Entendido",
    verPolitica: "Ver política",
  },
  en: {
    texto: "We use strictly necessary cookies so the site works properly (language, cart, and session). We do not use our own analytics or advertising cookies; external partner links apply their own policies when opened.",
    entendido: "Got it",
    verPolitica: "Cookie policy",
  },
};

// REQ-10788: el banner solo existe en es/en (gate 3 de los textos legales); cualquier otro idioma cae al español.
export function textoBanner(idioma: string | undefined): TextoBanner {
  return idioma === "en" ? BANNER_COOKIES.en : BANNER_COOKIES.es;
}

// REQ-11313: aviso con consentimiento. Mismo §B, con la analítica opcional; «Entendido» se vuelve «Aceptar» y «Solo necesarias».
export interface TextoBannerConsentimiento { texto: string; aceptar: string; soloNecesarias: string; verPolitica: string }

export const BANNER_COOKIES_CONSENTIMIENTO: Record<"es" | "en", TextoBannerConsentimiento> = {
  es: {
    texto: "Usamos cookies estrictamente necesarias para que el sitio funcione (idioma, carrito y sesión). Si usted acepta, también usamos cookies analíticas de Google Analytics para medir visitas y mejorar el sitio; no las usamos para publicidad. Los enlaces a socios externos aplican sus propias políticas al abrirse.",
    aceptar: "Aceptar",
    soloNecesarias: "Solo necesarias",
    verPolitica: "Ver política",
  },
  en: {
    texto: "We use strictly necessary cookies so the site works properly (language, cart, and session). If you accept, we also use Google Analytics cookies to measure visits and improve the site; we do not use them for advertising. External partner links apply their own policies when opened.",
    aceptar: "Accept",
    soloNecesarias: "Necessary only",
    verPolitica: "Cookie policy",
  },
};

// REQ-11313: mismo criterio de idioma que el §B (es/en; otro idioma cae al español).
export function textoBannerConsentimiento(idioma: string | undefined): TextoBannerConsentimiento {
  return idioma === "en" ? BANNER_COOKIES_CONSENTIMIENTO.en : BANNER_COOKIES_CONSENTIMIENTO.es;
}

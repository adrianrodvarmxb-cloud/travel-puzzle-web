/**
 * REQ-10788 / REQ-11313: textos del aviso de cookies (§B y aviso con consentimiento). Puro.
 * REQ-11928: 6 idiomas; pt, fr, de e it son traducción de cortesía (el español manda).
 * REQ-11395: separados de cookies.ts (que trae los textos completos de la política) para que solo los baje la vista del
 * aviso, y solo cuando se va a ver. cookies.ts los reexporta.
 */
import type { SupportedLanguage } from "@/types";

export interface TextoBanner { texto: string; entendido: string; verPolitica: string }

// REQ-10788: §B del dictamen, tal cual.
export const BANNER_COOKIES: Record<SupportedLanguage, TextoBanner> = {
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
  pt: {
    texto: "Usamos cookies estritamente necessários para o site funcionar (idioma, carrinho e sessão). Não usamos cookies analíticos nem publicitários próprios; os links para parceiros externos aplicam as próprias políticas ao abrir.",
    entendido: "Entendi",
    verPolitica: "Ver política",
  },
  fr: {
    texto: "Nous utilisons des cookies strictement nécessaires au fonctionnement du site (langue, panier et session). Nous n’utilisons pas de cookies d’analyse ni de publicité propres ; les liens vers des partenaires externes appliquent leurs propres politiques à l’ouverture.",
    entendido: "J’ai compris",
    verPolitica: "Voir la politique",
  },
  de: {
    texto: "Wir verwenden unbedingt erforderliche Cookies, damit die Website funktioniert (Sprache, Warenkorb und Sitzung). Wir verwenden keine eigenen Analyse- oder Werbe-Cookies; Links zu externen Partnern wenden beim Öffnen ihre eigenen Richtlinien an.",
    entendido: "Verstanden",
    verPolitica: "Richtlinie ansehen",
  },
  it: {
    texto: "Usiamo cookie strettamente necessari al funzionamento del sito (lingua, carrello e sessione). Non usiamo cookie analitici né pubblicitari propri; i link a partner esterni applicano le proprie politiche all’apertura.",
    entendido: "Ho capito",
    verPolitica: "Vedi la politica",
  },
};

// REQ-10788 REQ-11928: un idioma desconocido cae al español.
export function textoBanner(idioma: string | undefined): TextoBanner {
  return BANNER_COOKIES[idioma as SupportedLanguage] ?? BANNER_COOKIES.es;
}

// REQ-11313: aviso con consentimiento. Mismo §B, con la analítica opcional; «Entendido» se vuelve «Aceptar» y «Solo necesarias».
export interface TextoBannerConsentimiento { texto: string; aceptar: string; soloNecesarias: string; verPolitica: string }

export const BANNER_COOKIES_CONSENTIMIENTO: Record<SupportedLanguage, TextoBannerConsentimiento> = {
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
  pt: {
    texto: "Usamos cookies estritamente necessários para o site funcionar (idioma, carrinho e sessão). Se você aceitar, também usamos cookies analíticos do Google Analytics para medir visitas e melhorar o site; não os usamos para publicidade. Os links para parceiros externos aplicam as próprias políticas ao abrir.",
    aceptar: "Aceitar",
    soloNecesarias: "Somente necessários",
    verPolitica: "Ver política",
  },
  fr: {
    texto: "Nous utilisons des cookies strictement nécessaires au fonctionnement du site (langue, panier et session). Si vous acceptez, nous utilisons aussi des cookies d’analyse de Google Analytics pour mesurer les visites et améliorer le site ; nous ne les utilisons pas pour la publicité. Les liens vers des partenaires externes appliquent leurs propres politiques à l’ouverture.",
    aceptar: "Accepter",
    soloNecesarias: "Nécessaires uniquement",
    verPolitica: "Voir la politique",
  },
  de: {
    texto: "Wir verwenden unbedingt erforderliche Cookies, damit die Website funktioniert (Sprache, Warenkorb und Sitzung). Wenn Sie zustimmen, verwenden wir auch Analyse-Cookies von Google Analytics, um Besuche zu messen und die Website zu verbessern; wir nutzen sie nicht für Werbung. Links zu externen Partnern wenden beim Öffnen ihre eigenen Richtlinien an.",
    aceptar: "Akzeptieren",
    soloNecesarias: "Nur erforderliche",
    verPolitica: "Richtlinie ansehen",
  },
  it: {
    texto: "Usiamo cookie strettamente necessari al funzionamento del sito (lingua, carrello e sessione). Se accetta, usiamo anche i cookie analitici di Google Analytics per misurare le visite e migliorare il sito; non li usiamo per la pubblicità. I link a partner esterni applicano le proprie politiche all’apertura.",
    aceptar: "Accetta",
    soloNecesarias: "Solo necessari",
    verPolitica: "Vedi la politica",
  },
};

// REQ-11313: mismo criterio de idioma que el §B.
export function textoBannerConsentimiento(idioma: string | undefined): TextoBannerConsentimiento {
  return BANNER_COOKIES_CONSENTIMIENTO[idioma as SupportedLanguage] ?? BANNER_COOKIES_CONSENTIMIENTO.es;
}

// REQ-11928
export const LEER_MAS: Record<string, string> = { es: "Leer más", en: "Read more", pt: "Ler mais", fr: "Lire la suite", de: "Mehr lesen", it: "Leggi tutto" };

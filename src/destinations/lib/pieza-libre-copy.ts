/**
 * REQ-271: la categoría de los free tours se llama «Pieza libre» en todo lo que la nombra (decisión del PO, 6 nov 2026).
 * Única excepción: el precio verde «Free tour» de las tarjetas (tours.free). EN «Free Puzzle» (REQ-1103, reemplaza «Free tour»).
 * No reemplaza el título real del tour (FREETOUR C4) ni la colección «La Primera Pieza». Puro.
 */
import { ROUTES } from "./routes";
import { PRIMERA_PIEZA_LABEL } from "@/tours/lib/menu";
import { FREE_PUZZLE_LABEL } from "@/tours/lib/pieza-libre";

const PIEZA_LIBRE = "Pieza libre";

/** Título de la sección de la ciudad: «Pieza libre (La Primera Pieza)». */
export const freeSectionTitle = (): string => `${PIEZA_LIBRE} (${PRIMERA_PIEZA_LABEL})`;

/** Intro de la ciudad. */
export function cityFreeIntro(city: string, free: number, tours: number): string {
  // REQ-11015: sin conteos en 0.
  const parts = [free > 0 ? `${free} en ${PIEZA_LIBRE}` : "", tours > 0 ? `${tours} ${tours === 1 ? "tour" : "tours"}` : ""].filter(Boolean);
  return `${parts.join(" y ")} con guías locales en ${city}.`;
}

/** Título de respaldo (asunto y calendario de los correos) cuando no se encontró el tour. */
export function fallbackTourTitle(externalId: number | null | undefined, lang: string): string {
  // REQ-1103
  return `${lang === "es" ? PIEZA_LIBRE : FREE_PUZZLE_LABEL} ${externalId ?? ""}`.trim();
}

/**
 * REQ-11063 (Fase 2, ola 4; PO 4-12-2026: «Hubs por ciudad»): texto propio «Pieza libre en {ciudad}» para la página de la
 * ciudad con free tours, pensado para las búsquedas «free tour {ciudad}». No copia títulos ni descripciones del proveedor
 * (FREETOUR C2), no da montos de propina (no hay cifras por destino que no sean inventadas) y no usa la frase de la
 * insignia («Tú decides…», REQ-804). Solo dice lo que el sitio hace hoy.
 */
// REQ-11063
export function cityFreeExplainer(city: string, lang = "es"): { title: string; body: string[] } | null {
  if (lang === "en") return {
    title: `How a free tour works in ${city}`,
    body: [
      `A free tour in ${city} is a walk with a local guide who charges no fee up front: you book your place at no cost and, at the end, you give the guide what you feel is fair.`,
      `It is a good way to start getting to know ${city}: in a few hours you get your bearings and decide what you want to see at a slower pace. If your plans change, you cancel at no cost.`,
      `Tipping customs vary by country. If you are unsure how much to give in ${city}, ask us before your trip.`,
    ],
  };
  if (lang !== "es") return null; // pt/fr/de/it no se indexan
  return {
    title: `${PIEZA_LIBRE} en ${city}`,
    body: [
      `Un free tour en ${city} es un recorrido con un guía local que no cobra una tarifa por adelantado: reservas tu lugar gratis y al final le das al guía lo que consideres justo.`,
      `Es una buena forma de empezar a conocer ${city}: en pocas horas te ubicas y decides qué quieres ver con más calma. Si cambian tus planes, cancelas sin costo.`,
      `La costumbre de la propina cambia según el país. Si tienes dudas sobre cuánto dar en ${city}, pregúntanos antes de tu viaje.`,
    ],
  };
}

// REQ-11958: enlace al hub de free tours; solo en español, su único idioma.
export const enlaceFreeTours = (lang: string) => (lang === "es" ? { href: ROUTES.primeraPieza, label: "Cómo funciona un free tour" } : null);

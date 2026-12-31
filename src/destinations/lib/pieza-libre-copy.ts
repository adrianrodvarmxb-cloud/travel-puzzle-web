/**
 * REQ-271: la categoría de los free tours se llama «Pieza libre» en todo lo que la nombra (decisión del PO, 6 nov 2026).
 * Única excepción: el precio verde «Free tour» de las tarjetas (tours.free). EN «Free Puzzle» (REQ-1103, reemplaza «Free tour»).
 * No reemplaza el título real del tour (FREETOUR C4) ni la colección «La Primera Pieza». Puro.
 */
import { ROUTES } from "./routes";
import { PRIMERA_PIEZA_LABEL } from "@/tours/lib/menu";
import { FREE_PUZZLE_LABEL } from "@/tours/lib/pieza-libre";
import type { SupportedLanguage } from "@/types";

const PIEZA_LIBRE = "Pieza libre";

/** Título de la sección de la ciudad: «Pieza libre (La Primera Pieza)». */
export const freeSectionTitle = (): string => `${PIEZA_LIBRE} (${PRIMERA_PIEZA_LABEL})`;

/** Intro de la ciudad. */
export function cityFreeIntro(city: string, free: number, tours: number, conGuia = true): string {
  // REQ-11015: sin conteos en 0. REQ-12200: primero lo que tiene costo.
  const parts = [tours > 0 ? `${tours} ${tours === 1 ? "tour" : "tours"}${conGuia ? "" : " y experiencias"}` : "", free > 0 ? `${free} en ${PIEZA_LIBRE}` : ""].filter(Boolean);
  return `${parts.join(conGuia ? " y " : ", y ")}${conGuia ? " con guías locales" : ""} en ${city}.`; // REQ-416: «con guías locales» solo si todo lo tiene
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
const EXPLICACION: Record<SupportedLanguage, (c: string) => { title: string; body: string[] }> = {
  es: (c) => ({
    title: `${PIEZA_LIBRE} en ${c}`,
    body: [
      `Un free tour en ${c} es un recorrido con un guía local que no cobra una tarifa por adelantado: reservas tu lugar gratis y al final le das al guía lo que consideres justo.`,
      `Es una buena forma de empezar a conocer ${c}: en pocas horas te ubicas y decides qué quieres ver con más calma. Si cambian tus planes, cancelas sin costo.`,
      `La costumbre de la propina cambia según el país. Si tienes dudas sobre cuánto dar en ${c}, pregúntanos antes de tu viaje.`,
    ],
  }),
  en: (c) => ({
    title: `${FREE_PUZZLE_LABEL} in ${c}`,
    body: [
      `A free tour in ${c} is a walk with a local guide who charges no fee up front: you book your spot for free and, at the end, give the guide what you think is fair.`,
      `It is a good way to start getting to know ${c}: in a few hours you find your bearings and decide what you want to see at a slower pace. If your plans change, you cancel at no cost.`,
      `Tipping customs vary from country to country. If you are unsure how much to give in ${c}, ask us before your trip.`,
    ],
  }),
  pt: (c) => ({
    title: `${FREE_PUZZLE_LABEL} em ${c}`,
    body: [
      `Um free tour em ${c} é um passeio com um guia local que não cobra taxa antecipada: você reserva o seu lugar de graça e, no final, dá ao guia o que achar justo.`,
      `É uma boa forma de começar a conhecer ${c}: em poucas horas você se localiza e decide o que quer ver com mais calma. Se os planos mudarem, você cancela sem custo.`,
      `O costume da gorjeta muda de país para país. Se tiver dúvidas sobre quanto dar em ${c}, pergunte antes da viagem.`,
    ],
  }),
  fr: (c) => ({
    title: `${FREE_PUZZLE_LABEL} à ${c}`,
    body: [
      `Un free tour à ${c} est une visite avec un guide local qui ne demande aucun tarif à l’avance : vous réservez votre place gratuitement et, à la fin, vous donnez au guide ce qui vous semble juste.`,
      `C’est une bonne façon de commencer à découvrir ${c} : en quelques heures vous prenez vos repères et choisissez ce que vous voulez revoir plus calmement. Si vos projets changent, vous annulez sans frais.`,
      `L’usage du pourboire varie d’un pays à l’autre. Si vous hésitez sur le montant à donner à ${c}, demandez-nous avant votre voyage.`,
    ],
  }),
  de: (c) => ({
    title: `${FREE_PUZZLE_LABEL} in ${c}`,
    body: [
      `Ein free tour in ${c} ist ein Rundgang mit einem lokalen Guide, der vorab keinen Preis verlangt: Sie reservieren Ihren Platz kostenlos und geben dem Guide am Ende, was Sie für angemessen halten.`,
      `So lernen Sie ${c} gut kennen: In wenigen Stunden finden Sie sich zurecht und entscheiden, was Sie in Ruhe ansehen möchten. Ändern sich Ihre Pläne, stornieren Sie kostenlos.`,
      `Beim Trinkgeld hat jedes Land eigene Gewohnheiten. Wenn Sie unsicher sind, wie viel Sie in ${c} geben sollen, fragen Sie uns vor Ihrer Reise.`,
    ],
  }),
  it: (c) => ({
    title: `${FREE_PUZZLE_LABEL} a ${c}`,
    body: [
      `Un free tour a ${c} è una passeggiata con una guida locale che non chiede una tariffa in anticipo: prenoti il tuo posto gratis e alla fine dai alla guida quello che ritieni giusto.`,
      `È un buon modo per iniziare a conoscere ${c}: in poche ore ti orienti e decidi cosa vuoi vedere con più calma. Se i tuoi programmi cambiano, annulli senza costi.`,
      `L’usanza della mancia cambia da un paese all’altro. Se hai dubbi su quanto dare a ${c}, chiedicelo prima del viaggio.`,
    ],
  }),
};

// REQ-11063
export const cityFreeExplainer = (city: string, lang: SupportedLanguage = "es") => (EXPLICACION[lang] ?? EXPLICACION.en)(city);

// REQ-11958: enlace al hub de free tours; solo en español, su único idioma.
export const enlaceFreeTours = (lang: string) => (lang === "es" ? { href: ROUTES.primeraPieza, label: "Cómo funciona un free tour" } : null);

/**
 * REQ-10822 · Ficha única, ola 6 (plan §2: `lib/faq.ts`, «preguntas armadas con datos reales y textos de /ayuda»).
 * Confirmación del PO REQ-10630 (14-11-2026): «Sí, y también en las fichas de FREETOUR. Se arman con datos reales de
 * la ficha y con los mismos textos que la página de Ayuda». Reglas:
 * - Una pregunta por dato real; sin dato no hay pregunta; nunca «N/D» (plan §3).
 * - Duración e idioma salen del mismo dato que «Datos clave» (`key-facts.ts`) y, por tanto, que el voucher
 *   (dictamen punto 19, REQ-10803: la leyenda de cierre §K la agrega el bloque 16, no esta lib).
 * - Los textos generales (pago, propina, qué llevar, llegar tarde) son los de `src/help/lib/faq.ts`, sin copiarlos.
 * - Menos de tres preguntas: el bloque no sale (`FAQ_MIN` de `blocks.ts`; en FREETOUR además tras la revisión de
 *   cumplimiento, `freetourFaqEnabled`).
 * - Nunca nombra al operador ni trae neto o teléfonos (REQ-10540). Español e inglés (los demás idiomas usan inglés).
 * Puro.
 */
import { faqTopics } from "@/help/lib/faq";
import { FAQ_MIN } from "./blocks";
import { keyFactsRows } from "./key-facts";
import type { FichaModel } from "./model";

export type FichaFaqId = "cancelacion" | "duracion" | "punto-de-encuentro" | "idioma" | "que-llevar" | "ninos" | "pago" | "gratis" | "llegar-tarde";
export interface FichaFaq { id: FichaFaqId; q: string; a: string }

const COPY = {
  es: {
    cancelacion: "¿Puedo cancelar sin cargo?",
    duracion: "¿Cuánto dura?",
    duracionA: (d: string) => `Dura ${d}.`,
    punto: "¿Dónde es el punto de encuentro?",
    puntoA: (t: string) => `En ${t}. Los detalles exactos vienen en tu confirmación.`,
    idioma: "¿En qué idioma es?",
    idiomaA: (l: string) => `El guía habla ${l}.`,
    ninos: "¿Pueden ir niños?",
    ninosA: (a: number, b: number) => `Sí. La tarifa de niño aplica de ${a} a ${b} años.`,
    lista: (xs: string[]) => xs.join(", ") + ".",
    // REQ-11068 (pedido de ficha F11): «experiencias», no «tours».
    pago: "¿Cómo se pagan las experiencias con costo?",
    pagoA: "El precio, la forma de pago y la política de cancelación se muestran en cada experiencia antes de reservar, y vienen también en tu confirmación.",
    tarde: "¿Qué pasa si llego tarde o no me presento?",
    tardeA: "Preséntate puntual en el punto de encuentro: si no, el prestador puede negarte el acceso sin reembolso. En las experiencias con costo, no presentarte puede generar el cargo que la experiencia indique antes de reservar.",
  },
  en: {
    cancelacion: "Can I cancel free of charge?",
    duracion: "How long does it take?",
    duracionA: (d: string) => `It takes ${d}.`,
    punto: "Where is the meeting point?",
    puntoA: (t: string) => `At ${t}. The exact details come with your confirmation.`,
    idioma: "What language is it in?",
    idiomaA: (l: string) => `The guide speaks ${l}.`,
    ninos: "Can children join?",
    ninosA: (a: number, b: number) => `Yes. The child rate applies from ${a} to ${b} years old.`,
    lista: (xs: string[]) => xs.join(", ") + ".",
    pago: "How do I pay for paid experiences?",
    pagoA: "The price, payment method and cancellation policy are shown on each experience before you book, and they're also in your confirmation.",
    tarde: "What if I'm late or don't show up?",
    tardeA: "Be on time at the meeting point: otherwise the provider may deny access without a refund. On paid experiences, not showing up may incur the charge the experience states before booking.",
  },
};

const helpItem = (lang: "es" | "en", id: string) => faqTopics(lang).flatMap((t) => t.items).find((i) => i.id === id) ?? null;
const isFree = (f: FichaModel) => f.price !== null && f.price.amount <= 0 && f.booking.chargedBy === "none";

/** Preguntas de la ficha, en el orden fijo, solo con datos reales. */
// REQ-10822
export function faqFor(f: FichaModel): FichaFaq[] {
  const lang: "es" | "en" = f.lang === "es" ? "es" : "en";
  const c = COPY[lang];
  const facts = keyFactsRows(f.facts, f.lang);
  const fact = (id: string) => facts.find((r) => r.id === id)?.value ?? null;
  const out: FichaFaq[] = [];

  // REQ-10998 (pedido de ficha D3): la cancelación va completa una sola vez (Condiciones) y como etiqueta junto al
  // precio; ya no se repite como pregunta frecuente.

  // REQ-11068 (pedido de ficha M5): «solo las que aportan algo nuevo». La duración ya está en Datos clave y el punto de
  // encuentro en su bloque: ya no se repiten como pregunta (el texto queda en COPY por si se vuelven a pedir).
  const meetingTitle = f.meeting.title?.trim();
  // REQ-11068 (pedido de ficha M5/F11): «cómo se paga» y «llegar tarde» solo aplican cuando cobra un tercero (su enlace o
  // en destino); lo que cobra Travel Puzzle ya lo explica el panel y la cláusula de inasistencia de Garantías.
  const terceroCobra = f.booking.chargedBy !== "travelpuzzle";

  const idioma = fact("idiomas");
  if (idioma) out.push({ id: "idioma", q: c.idioma, a: c.idiomaA(idioma) });

  const llevar = f.whatToBring.map((s) => s.trim()).filter(Boolean);
  const llevarHelp = helpItem(lang, "que-llevar");
  if (llevar.length && llevarHelp) out.push({ id: "que-llevar", q: llevarHelp.q, a: c.lista(llevar) });

  if (f.facts.ages && f.facts.ages.childTo >= f.facts.ages.childFrom) out.push({ id: "ninos", q: c.ninos, a: c.ninosA(f.facts.ages.childFrom, f.facts.ages.childTo) });

  if (f.price && isFree(f)) {
    const h = helpItem(lang, "gratis");
    if (h) out.push({ id: "gratis", q: h.q, a: h.a });
  } else if (f.price && terceroCobra) out.push({ id: "pago", q: c.pago, a: c.pagoA }); // REQ-11068

  if (meetingTitle && terceroCobra) out.push({ id: "llegar-tarde", q: c.tarde, a: c.tardeA }); // REQ-11068

  return out;
}

/** ¿Hay suficientes preguntas para mostrar el bloque? (misma regla que `blocks.ts`). */
// REQ-10822
export function faqVisible(qs: FichaFaq[]): boolean {
  return qs.length >= FAQ_MIN;
}

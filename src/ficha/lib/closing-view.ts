/**
 * REQ-10839, REQ-10840, REQ-10841 (y REQ-10803) · Ficha única, ola 7, bloques 16 «Preguntas frecuentes», 17 «Mila» y
 * 18 «Reseñas» (plan §3). Puro: sin I/O, sin banderas y sin reloj; la visibilidad de cada bloque la decide
 * `blocks.ts` (FAQ_MIN, `milaEnabled`, `freetourFaqEnabled`) y aquí solo se arma lo que cada bloque pinta.
 * - 16: las preguntas de `faq.ts` (mismo dato que «Datos clave» y el voucher) y, al cierre, la leyenda §K literal del
 *   dictamen del abogado (19-11-2026, punto 19; arts. 32 y 42 LFPC). La versión en español es la vinculante (§J), así
 *   que la leyenda sale en español en todos los idiomas hasta que el abogado firme sus traducciones (ola 14).
 * - 17: acceso a Mila por WhatsApp con el contexto de la ficha (decisión 41, `whatsapp-context.ts`) y el aviso de que
 *   es una asistente con IA. Apagada en FREETOUR (decisión 42, regla B3): null.
 * - 18: reseñas filtradas por proveedor (solo las del mismo proveedor de la ficha) y las propias de Travel Puzzle, que
 *   ya llegan moderadas (aprobadas); fuera las que nombran la plataforma (REQ-171). Proveedor con nota oculta
 *   (decisión 18, Tangol): sin conteo y solo las propias.
 */
import type { ReviewView } from "@/reviews/load";
import { withoutPlatformMentions } from "@/reviews/lib/platform-mention";
import { FREETOUR_PROVIDER } from "./blocks";
import { faqFor, faqVisible, type FichaFaq } from "./faq";
import type { FichaLang, FichaModel } from "./model";
import type { FichaPrefill } from "./prefill";
import { showsProviderRating } from "./rating-visibility";
import { whatsappLink } from "./whatsapp-context";
import { avisoJ, textoLegalEn, type AvisoJView } from "./textos-idiomas"; // REQ-11427
import { LEGAL_PATHS } from "@/legal/lib/labels";

/** §K del dictamen del abogado (19-11-2026), literal. No se edita sin su firma. */
// REQ-10803
export const FAQ_LEGEND_K =
  "La información aquí resumida tiene carácter orientativo; las condiciones exactas, horarios definitivos y reglas de cancelación aplicables a su reserva son los establecidos en la ficha específica del servicio, en su confirmación y en nuestros Términos y Condiciones.";

const COPY = {
  es: {
    preguntas: "Preguntas frecuentes",
    mila: "¿Te quedó alguna duda?",
    milaBody: "Escríbele a Mila, nuestra asistente con inteligencia artificial, por WhatsApp. El mensaje ya lleva el código de esta experiencia.",
    milaCta: "Escribir a Mila",
    resenas: "Reseñas",
    total: (n: number) => `${n} ${n === 1 ? "reseña" : "reseñas"}`,
  },
  en: {
    preguntas: "Frequently asked questions",
    mila: "Any questions left?",
    milaBody: "Message Mila, our AI assistant, on WhatsApp. The message already includes this experience's code.",
    milaCta: "Message Mila",
    resenas: "Reviews",
    total: (n: number) => `${n} ${n === 1 ? "review" : "reviews"}`,
  },
};
// REQ-11427: el cierre de la ficha (preguntas, Mila y reseñas) en pt, fr, it y de.
const COPY_OTROS: Record<"pt" | "fr" | "it" | "de", (typeof COPY)["es"]> = {
  pt: { preguntas: "Perguntas frequentes", mila: "Ficou alguma dúvida?", milaBody: "Escreva para a Mila, nossa assistente com inteligência artificial, pelo WhatsApp. A mensagem já leva o código desta experiência.", milaCta: "Escrever para a Mila", resenas: "Avaliações", total: (n: number) => `${n} ${n === 1 ? "avaliação" : "avaliações"}` },
  fr: { preguntas: "Questions fréquentes", mila: "Une question ?", milaBody: "Écrivez à Mila, notre assistante dotée d'intelligence artificielle, sur WhatsApp. Le message contient déjà le code de cette expérience.", milaCta: "Écrire à Mila", resenas: "Avis", total: (n: number) => `${n} avis` },
  it: { preguntas: "Domande frequenti", mila: "Hai ancora qualche dubbio?", milaBody: "Scrivi a Mila, la nostra assistente con intelligenza artificiale, su WhatsApp. Il messaggio contiene già il codice di questa esperienza.", milaCta: "Scrivi a Mila", resenas: "Recensioni", total: (n: number) => `${n} ${n === 1 ? "recensione" : "recensioni"}` },
  de: { preguntas: "Häufige Fragen", mila: "Noch Fragen?", milaBody: "Schreiben Sie Mila, unserer KI-Assistentin, über WhatsApp. Die Nachricht enthält bereits den Code dieses Erlebnisses.", milaCta: "Mila schreiben", resenas: "Bewertungen", total: (n: number) => `${n} ${n === 1 ? "Bewertung" : "Bewertungen"}` },
};
const copy = (lang: FichaLang) => (lang === "es" ? COPY.es : lang === "en" ? COPY.en : COPY_OTROS[lang as keyof typeof COPY_OTROS] ?? COPY.en);

/** Rótulo del acceso a Mila; lo reusa el panel de reserva (REQ-10856, decisión 43) sin copiar el texto. */
// REQ-10840 REQ-10856
export const milaCta = (lang: FichaLang): string => copy(lang).milaCta;

export interface FaqBlockView { heading: string; items: FichaFaq[]; legend: string; /** REQ-11427 */ legendLang?: string; /** REQ-11427: leyenda §J si la §K salió traducida. */ aviso?: AvisoJView | null }

/** Bloque 16: preguntas y leyenda §K al cierre; null si no hay suficientes preguntas. */
// REQ-10839 REQ-10803
export function faqBlockView(f: FichaModel): FaqBlockView | null {
  const items = faqFor(f);
  if (!faqVisible(items)) return null;
  // REQ-11427: la §K en el idioma de la ficha (traducción de cortesía) y, si salió traducida, la leyenda §J.
  const k = textoLegalEn(FAQ_LEGEND_K, f.lang);
  return { heading: copy(f.lang).preguntas, items, legend: k.text, legendLang: k.lang, aviso: k.traducido ? avisoJ(f.lang, LEGAL_PATHS.terms) : null };
}

export interface MilaBlockView { heading: string; body: string; cta: string; href: string }

/** Bloque 17: liga a Mila con el contexto de la ficha; null en FREETOUR o sin número configurado. */
// REQ-10840
export function milaBlockView(f: FichaModel, number: string | null | undefined, prefill: FichaPrefill): MilaBlockView | null {
  if (f.provider === FREETOUR_PROVIDER) return null;
  const href = whatsappLink(number, f, prefill);
  if (!href) return null;
  const c = copy(f.lang);
  return { heading: c.mila, body: c.milaBody, cta: c.milaCta, href };
}

/** Reseña con el proveedor de donde viene (las propias de Travel Puzzle llevan `verified`). */
export type FichaReviewInput = ReviewView & { provider?: string | null };

export interface ReviewsBlockView { heading: string; totalText: string | null; items: ReviewView[] }

const strip = ({ provider: _p, ...r }: FichaReviewInput): ReviewView => r;

/**
 * REQ-11080: las reseñas que trae la caché del proveedor del tour (hoy solo FREETOUR, `tours/detail-props.ts`) no
 * llevan de dónde vienen; aquí se etiquetan con el proveedor de la ficha para que el bloque 18 las reconozca como
 * reseñas de ese tour (C7). No toca las que ya traen proveedor; sin proveedor, igual. Pura.
 */
// REQ-11080
export function tagProviderReviews(reviews: readonly FichaReviewInput[], provider: string | null | undefined): FichaReviewInput[] {
  const p = (provider ?? "").trim().toLowerCase();
  if (!p) return [...reviews];
  return reviews.map((r) => ((r.provider ?? "").trim() ? r : { ...r, provider: p }));
}

/** Bloque 18: reseñas del mismo proveedor y las propias; null si no queda ninguna. */
// REQ-10841
export function reviewsBlockView(f: Pick<FichaModel, "provider" | "lang">, reviews: FichaReviewInput[], total: number): ReviewsBlockView | null {
  const provider = f.provider.trim().toLowerCase();
  const showsProvider = showsProviderRating(provider);
  const kept = reviews.filter((r) => r.verified === true || (showsProvider && (r.provider ?? "").trim().toLowerCase() === provider));
  const items = withoutPlatformMentions(kept.map(strip));
  if (!items.length) return null;
  const c = copy(f.lang);
  const n = Math.max(Number.isFinite(total) ? Math.trunc(total) : 0, items.length);
  return { heading: c.resenas, totalText: showsProvider ? c.total(n) : null, items };
}

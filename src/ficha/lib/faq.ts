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
 * - Nunca nombra al operador ni trae neto o teléfonos (REQ-10540). En los 6 idiomas del sitio (REQ-11427).
 * Puro.
 */
import { faqTopics } from "@/help/lib/faq";
import { FAQ_MIN } from "./blocks";
import { respuestaNinos } from "./edad-permitida"; // REQ-11775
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
  // REQ-11427: pt, fr, it y de.
  pt: {
    cancelacion: "Posso cancelar sem custo?",
    duracion: "Quanto tempo dura?",
    duracionA: (d: string) => `Dura ${d}.`,
    punto: "Onde é o ponto de encontro?",
    puntoA: (t: string) => `Em ${t}. Os detalhes exatos vêm na sua confirmação.`,
    idioma: "Em que idioma é?",
    idiomaA: (l: string) => `O guia fala ${l}.`,
    ninos: "Crianças podem ir?",
    ninosA: (a: number, b: number) => `Sim. A tarifa infantil vale de ${a} a ${b} anos.`,
    lista: (xs: string[]) => xs.join(", ") + ".",
    pago: "Como se pagam as experiências pagas?",
    pagoA: "O preço, a forma de pagamento e a política de cancelamento aparecem em cada experiência antes de reservar e também vêm na sua confirmação.",
    tarde: "O que acontece se eu chegar atrasado ou não comparecer?",
    tardeA: "Chegue pontualmente ao ponto de encontro: caso contrário, o prestador pode negar o acesso sem reembolso. Nas experiências pagas, não comparecer pode gerar a cobrança que a experiência indica antes de reservar.",
  },
  fr: {
    cancelacion: "Puis-je annuler sans frais ?",
    duracion: "Combien de temps dure-t-il ?",
    duracionA: (d: string) => `Durée : ${d}.`,
    punto: "Où est le point de rendez-vous ?",
    puntoA: (t: string) => `${t}. Les détails exacts figurent dans votre confirmation.`,
    idioma: "Dans quelle langue ?",
    idiomaA: (l: string) => `Le guide parle ${l}.`,
    ninos: "Les enfants peuvent-ils participer ?",
    ninosA: (a: number, b: number) => `Oui. Le tarif enfant s'applique de ${a} à ${b} ans.`,
    lista: (xs: string[]) => xs.join(", ") + ".",
    pago: "Comment payer les expériences payantes ?",
    pagoA: "Le prix, le mode de paiement et la politique d'annulation sont indiqués sur chaque expérience avant la réservation et figurent aussi dans votre confirmation.",
    tarde: "Que se passe-t-il si j'arrive en retard ou si je ne me présente pas ?",
    tardeA: "Soyez ponctuel au point de rendez-vous : sinon, le prestataire peut vous refuser l'accès sans remboursement. Pour les expériences payantes, ne pas vous présenter peut entraîner les frais que l'expérience indique avant la réservation.",
  },
  it: {
    cancelacion: "Posso cancellare senza costi?",
    duracion: "Quanto dura?",
    duracionA: (d: string) => `Dura ${d}.`,
    punto: "Dov'è il punto d'incontro?",
    puntoA: (t: string) => `${t}. I dettagli esatti arrivano con la conferma.`,
    idioma: "In che lingua si svolge?",
    idiomaA: (l: string) => `La guida parla ${l}.`,
    ninos: "Possono partecipare i bambini?",
    ninosA: (a: number, b: number) => `Sì. La tariffa bambini si applica dai ${a} ai ${b} anni.`,
    lista: (xs: string[]) => xs.join(", ") + ".",
    pago: "Come si pagano le esperienze a pagamento?",
    pagoA: "Il prezzo, il metodo di pagamento e la politica di cancellazione sono indicati in ogni esperienza prima della prenotazione e si trovano anche nella conferma.",
    tarde: "Cosa succede se arrivo in ritardo o non mi presento?",
    tardeA: "Presentati puntuale al punto d'incontro: altrimenti il fornitore può negarti l'accesso senza rimborso. Nelle esperienze a pagamento, la mancata presentazione può comportare l'addebito che l'esperienza indica prima della prenotazione.",
  },
  de: {
    cancelacion: "Kann ich kostenlos stornieren?",
    duracion: "Wie lange dauert es?",
    duracionA: (d: string) => `Dauer: ${d}.`,
    punto: "Wo ist der Treffpunkt?",
    puntoA: (t: string) => `${t}. Die genauen Details stehen in Ihrer Bestätigung.`,
    idioma: "In welcher Sprache?",
    idiomaA: (l: string) => `Der Guide spricht ${l}.`,
    ninos: "Können Kinder teilnehmen?",
    ninosA: (a: number, b: number) => `Ja. Der Kindertarif gilt von ${a} bis ${b} Jahren.`,
    lista: (xs: string[]) => xs.join(", ") + ".",
    pago: "Wie bezahle ich kostenpflichtige Erlebnisse?",
    pagoA: "Preis, Zahlungsart und Stornobedingungen stehen vor der Buchung bei jedem Erlebnis und auch in Ihrer Bestätigung.",
    tarde: "Was passiert, wenn ich zu spät komme oder nicht erscheine?",
    tardeA: "Seien Sie pünktlich am Treffpunkt: Andernfalls kann der Anbieter Ihnen den Zutritt ohne Erstattung verweigern. Bei kostenpflichtigen Erlebnissen kann ein Nichterscheinen die Gebühr auslösen, die das Erlebnis vor der Buchung angibt.",
  },
};

type FaqLang = keyof typeof COPY;
const helpItem = (lang: FaqLang, id: string) => faqTopics(lang).flatMap((t) => t.items).find((i) => i.id === id) ?? null;
const isFree = (f: FichaModel) => f.price !== null && f.price.amount <= 0 && f.booking.chargedBy === "none";

/** Preguntas de la ficha, en el orden fijo, solo con datos reales. */
// REQ-10822
export function faqFor(f: FichaModel): FichaFaq[] {
  const lang: FaqLang = f.lang in COPY ? (f.lang as FaqLang) : "en"; // REQ-11427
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

  const ninos = respuestaNinos(f.facts.allowedAge, f.facts.ages, lang); // REQ-11775
  if (ninos) out.push({ id: "ninos", q: c.ninos, a: ninos });
  else if (f.facts.ages && f.facts.ages.childTo >= f.facts.ages.childFrom) out.push({ id: "ninos", q: c.ninos, a: c.ninosA(f.facts.ages.childFrom, f.facts.ages.childTo) });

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

/**
 * REQ-10858 · Ficha única, ola 7 (plan §2: «las tres páginas de ficha eligen plantilla por bandera»; §3: 21 bloques;
 * §5 DIP: la plantilla recibe las vistas ya armadas). Arma, a partir del modelo común y de lo que llega aparte
 * (reseñas, tarjetas de transporte y de otras experiencias, prefill, número de WhatsApp, país del visitante, tipos de
 * cambio y banderas resueltas), las props de cada uno de los 21 bloques y la vista del panel, con las mismas funciones
 * puras que ya tienen prueba por bloque (ola 6 y ola 7). Puro: sin I/O, sin reloj, sin `process.env`, sin `Intl`
 * (INC-001). Qué bloque sale lo decide `blocksFor` (REQ-10780); aquí solo se arma lo que cada bloque pinta.
 * Un bloque cuya vista queda en null igual recibe sus props: el componente ya devuelve vacío sin «N/D».
 */
import { encabezadoIncluye } from "./promesas"; // REQ-11975
import { OPERATOR_AT_END } from "./operator"; // REQ-11189
import { bookingSteps } from "@/trips/lib/booking-steps";
import type { TransferCardView } from "@/trips/lib/transfer-card";
import { blocksFor, FREETOUR_PROVIDER, type BlockContext, type BlockId } from "./blocks";
import { briefHeading, briefParts, briefText } from "./brief-view";
import {
  faqBlockView, milaBlockView, reviewsBlockView,
  type FaqBlockView, type FichaReviewInput, type MilaBlockView, type ReviewsBlockView,
} from "./closing-view";
import { beforeYouGoView, conditionsText, conditionsView, importantInfoView, type BeforeYouGoView, type ConditionsView, type ImportantInfoView } from "./conditions-view";
import { contentHeading, descriptionHtml, highlightItems, itineraryDays, type ItineraryDayView } from "./content-view";
import {
  completeTripBlockView, otherExperiencesBlockView,
  type CompleteTripBlockView, type OtherCard, type OtherExperiencesBlockView, type TransportCard,
} from "./cross-sell-view";
import { fichaCrumbs, type FichaCrumb } from "./crumbs";
import { faqFor, type FichaFaq } from "./faq";
import { galleryLayout, type GalleryLayout } from "./gallery";
import { guaranteesBlockView, type GuaranteesBlockView } from "./guarantees";
import { keyFactsRows, type KeyFactRow } from "./key-facts";
import type { FxTable } from "./local-price";
import type { FichaModel } from "./model";
import { panelPlan, type PanelFlags, type PanelPlan } from "./panel-plan";
import { cobroStripeDe, panelView, type PanelView } from "./panel-view";
import { endPointView, includesView, meetingView, optionCards, optionsHeading, pickupLine, practicalText, type EndPointView, type IncludesView, type MeetingView, type OptionCard } from "./practical-view";
import { addonCards, type AddonCard } from "./addons";
import type { FichaPrefill } from "./prefill";
import { taxonomyChips, type TaxonomyChip } from "./taxonomy-view";
import { titleView, type TitleView } from "./title";
import { withoutOperatorInMeeting, withoutOperatorName, withoutPriceDisclaimerNotes } from "./operator"; // REQ-11462…11464

/** Banderas ya resueltas por el servidor (ningún bloque lee `process.env`). */
export interface PageViewFlags extends PanelFlags, Pick<BlockContext, "milaEnabled" | "freetourFaqEnabled"> {
  /** REQ-11788: FREETOUR_CHATBOT_ENABLED; encendida, la ayuda del panel de FREETOUR también es Mila. */
  milaFreetour?: boolean;
  /** CART_ADD_ENABLED: botón «Agregar a mi viaje» (decisión 23). */
  cartEnabled: boolean;
  /** STRIPE_HOLD_ENABLED: «Cómo funciona tu reserva» con retención en tarjeta o con liga de pago (REQ-059). */
  cardHold: boolean;
  /** REQ-12302: TAXONOMY_CIRCUIT_EXTRA_ENABLED; nivel de confort en cada opción de hotel. */
  confort?: boolean;
  /** Garantías de FREETOUR solo con su revisión de cumplimiento (REQ-10804). */
  freetourGuarantees?: boolean;
  /** REQ-10874: LOCAL_CURRENCY_ENABLED; encendida, el panel lleva la ruta para pedir el precio en la moneda del visitante. */
  localCurrency?: boolean;
  /** REQ-10882: FICHA_ADDONS_ENABLED; encendida, el bloque 12 lleva los adicionales visibles del proveedor (REQ-10881). */
  addons?: boolean;
  /** REQ-10889: FICHA_PROVIDER_GUARANTEES_ENABLED; encendida, el bloque 21 de un viaje de agencia muestra solo las garantías del proveedor. */
  providerGuarantees?: boolean;
}

export interface PageViewsInput {
  f: FichaModel;
  prefill: FichaPrefill;
  /** Número de WhatsApp de Travel Puzzle; null = sin Mila ni asesor. */
  whatsapp: string | null;
  /**
   * País del visitante y tipos de cambio (decisión 32). REQ-10874: el HTML de la ficha lo guarda el borde (REQ-3318), así
   * que la página debe pasar `visitorCountry: null` (precio en la moneda del proveedor, igual para todos) y el navegador
   * pide su precio local a `/api/precio-local`; un país aquí solo tiene sentido en salidas que no se guardan (correo, Mila).
   */
  visitorCountry: string | null;
  fx: FxTable | null;
  flags: PageViewFlags;
  /** Lo que llega aparte del modelo (bloques 18, 19 y 20); vacío = el bloque no sale. */
  reviews: { items: FichaReviewInput[]; total: number };
  transport: TransportCard[];
  kiwitaxi: TransferCardView | null;
  others: { paid: OtherCard[]; free: OtherCard[]; includePaid: boolean };
  /** Ancla del apartado del proveedor en T&C (ola 14); null = enlace general. */
  providerAnchor?: string | null;
  /** REQ-10881: «hoy» en ISO (AAAA-MM-DD) para no mostrar adicionales de temporada ya vencida; sin él no se juzga. Lo da el borde, nunca `Date.now()` al pintar (INC-001). */
  today?: string;
}

/** Props de cada bloque (mismas que reciben los componentes de `src/components/ficha/blocks/`; la prueba lo amarra). */
export interface FichaViews {
  migas?: { items: FichaCrumb[] };
  galeria?: { layout: GalleryLayout; title: string; lang?: string };
  titulo?: { view: TitleView };
  taxonomia?: { chips: TaxonomyChip[] };
  "datos-clave"?: { rows: KeyFactRow[] };
  "en-breve"?: { text: string | null; heading: string; rest?: string | null; moreLabel?: string };
  destacado?: { items: string[]; heading: string };
  descripcion?: { html: string | null; heading: string };
  itinerario?: { days: ItineraryDayView[]; heading: string };
  incluye?: { view: IncludesView; headings: { incluye: string; noIncluye: string } };
  "punto-de-encuentro"?: { view: MeetingView | null; /** REQ-10908 */ pickup?: string | null; /** REQ-10901 */ end?: EndPointView | null; text: { heading: string; directions: string; zone: string; zoneNote: string } };
  opciones?: { cards: OptionCard[]; heading: string; addons?: AddonCard[] };
  "antes-de-ir"?: { view: BeforeYouGoView | null; text: { heading: string; bring: string; requirements: string; /** REQ-10907 */ visa?: string } };
  condiciones?: { view: ConditionsView; text: { heading: string; cancellation: string } };
  "informacion-importante"?: { view: ImportantInfoView | null; heading: string };
  preguntas?: { view: FaqBlockView | null };
  mila?: { view: MilaBlockView | null };
  resenas?: { view: ReviewsBlockView | null; language: string };
  "completa-tu-viaje"?: { view: CompleteTripBlockView | null };
  "otras-experiencias"?: { view: OtherExperiencesBlockView | null };
  garantias?: { view: GuaranteesBlockView };
}

export interface FichaPageViews {
  /** Bloques visibles en orden (`blocksFor`). */
  order: BlockId[];
  views: FichaViews;
  plan: PanelPlan;
  panel: PanelView;
  faq: FichaFaq[];
}

/** Tarjeta de la franja de transporte de hoy (`transportForPlace`, REQ-10751) → tarjeta del bloque 19; sin ruta o título, fuera. */
// REQ-10860
export function transportCardsFrom(items: ReadonlyArray<{ id: string; path: string; title: string; image: string | null; provider?: string | null }>): TransportCard[] {
  return items
    .filter((i) => !!i.id && !!i.path?.trim() && !!i.title?.trim())
    .map((i) => ({ id: i.id, title: i.title.trim(), href: i.path, provider: i.provider ?? null, imageUrl: i.image ?? null }));
}

/** REQ-11070 (pedido de ficha C2): «En breve» con la primera parte a la vista y el resto tras «Ver más». */
function enBreveView(text: string | null, lang: FichaModel["lang"]): NonNullable<FichaViews["en-breve"]> {
  const p = briefParts(text, lang);
  return { text: p?.lead ?? null, heading: briefHeading(lang), rest: p?.rest ?? null, moreLabel: p?.moreLabel };
}

/** PO, 16 dic 2026: el operador solo en «Operado por» (sin «anfitrión de X») y sin notas de tarifas variables; FREETOUR igual. */
// REQ-11462, REQ-11463, REQ-11464
export function comoReferentes(f: FichaModel): FichaModel {
  if (f.provider === FREETOUR_PROVIDER) return f;
  const op = f.operator;
  const nm = (t: string) => withoutOperatorName(t, op, f.lang); // REQ-11464
  const nmN = (t: string | null | undefined) => (t ? nm(t) : t ?? null);
  const meet = (t: string | null | undefined) => nmN(withoutOperatorInMeeting(t ?? null, op));
  return {
    ...f,
    brief: nmN(f.brief),
    highlights: f.highlights.map(nm),
    descriptionHtml: nmN(f.descriptionHtml),
    itinerary: f.itinerary.map((d) => ({ ...d, title: nmN(d.title), text: nm(d.text) })),
    includes: f.includes.map(nm),
    excludes: f.excludes.map(nm),
    meeting: { ...f.meeting, title: meet(f.meeting.title) },
    meetingText: meet(f.meetingText),
    whatToBring: f.whatToBring.map(nm),
    requirements: f.requirements.map(nm),
    notes: withoutPriceDisclaimerNotes(f.notes).map(nm),
    endPoint: f.endPoint ? { ...f.endPoint, text: nm(f.endPoint.text) } : f.endPoint,
    options: f.options.map((o) => ({ ...o, name: nm(o.name) })),
    ...(f.addons ? { addons: f.addons.map((a) => ({ ...a, name: nm(a.name), note: nmN(a.note) })) } : {}),
  };
}

/** Las props de los 21 bloques, siempre completas; la plantilla pinta solo los de `order`. */
// REQ-10858
export function fichaViews(i: Omit<PageViewsInput, "visitorCountry" | "fx"> & { /** REQ-11458 */ fx?: FxTable | null }): FichaViews {
  const { flags } = i;
  const f = comoReferentes(i.f); // PO 16 dic 2026
  const lang = f.lang;
  const optionCardsView = optionCards(f.options, lang, { localCurrency: !!flags.localCurrency, cobroStripe: cobroStripeDe(f), fx: i.fx ?? null, confort: !!flags.confort /* REQ-12302 */ }); // REQ-10879, REQ-11211, REQ-11458
  // REQ-11079: en FREETOUR la reserva va por calendario en vivo y cobra el proveedor (D5, D6): los pasos de solicitud,
  // confirmación en 48 h y liga de Stripe no aplican; el panel explica su cobro y la cancelación sale aquí igual.
  const steps = bookingSteps(lang, { cardHold: flags.cardHold });
  // REQ-11149: en Tangol tampoco: la retención dura segundos y la reserva y el cobro pasan en el mismo momento (PO, 6-12-2026).
  const sinPasos = f.provider === FREETOUR_PROVIDER || f.provider === "tangol";
  const conditions = conditionsView(f.cancellation, lang, sinPasos ? { ...steps, steps: [] } : steps, { reembolsoTotal: cobroStripeDe(f) }); // REQ-11403: FREETOUR no (cobra FREETOUR)
  return {
    migas: { items: fichaCrumbs({ country: f.country, city: f.city, title: f.title, lang }) },
    galeria: { layout: galleryLayout(f.gallery), title: f.title, lang },
    titulo: { view: titleView({ title: f.title, rating: f.rating, provider: f.provider, lang }) },
    taxonomia: { chips: taxonomyChips(f.taxonomy, f.provider) },
    "datos-clave": { rows: keyFactsRows(f.facts, lang, { cancellationHours: f.cancellation?.hours ?? null, cancellationTiers: f.cancellation?.tiers ? f.cancellation.text : null /* REQ-12344 */ }) }, // REQ-11065 (pedido de ficha M1)
    "en-breve": enBreveView(briefText({ brief: f.brief, provider: f.provider, operator: f.operator }), lang), // REQ-11070 (pedido de ficha C2)
    destacado: { items: highlightItems(f.highlights), heading: contentHeading("destacado", lang) },
    descripcion: { html: descriptionHtml(f.descriptionHtml, f.provider), heading: contentHeading("descripcion", lang) },
    itinerario: { days: itineraryDays(f.itinerary, lang), heading: contentHeading("itinerario", lang) },
    incluye: { view: includesView(f.includes, f.excludes), headings: { incluye: encabezadoIncluye(f.provider === FREETOUR_PROVIDER && f.price === null, lang, practicalText("incluye", lang)) /* REQ-11975 */, noIncluye: practicalText("noIncluye", lang) } },
    "punto-de-encuentro": {
      view: meetingView(f.meeting, f.meetingText ?? null), // REQ-11071 (pedido de ficha C3)
      pickup: pickupLine(f.hotelPickup, lang), // REQ-10908
      end: endPointView(f.endPoint, f.meeting.title, lang), // REQ-10901
      text: { heading: practicalText("puntoDeEncuentro", lang), directions: practicalText("comoLlegar", lang), zone: practicalText("zona", lang), zoneNote: practicalText("zonaNota", lang) },
    },
    opciones: {
      cards: optionCardsView,
      heading: optionsHeading(optionCardsView, lang), // REQ-10997 (pedido de ficha D2/F7)
      addons: flags.addons ? addonCards(f.addons ?? [], lang, { localCurrency: !!flags.localCurrency, today: i.today, cobroStripe: cobroStripeDe(f) }) : [], // REQ-10881, REQ-10882
    },
    "antes-de-ir": {
      view: beforeYouGoView(f.whatToBring, f.requirements, f.visa ?? []), // REQ-10907
      text: { heading: conditionsText("antesDeIr", lang), bring: conditionsText("queLlevar", lang), requirements: conditionsText("requisitos", lang), visa: conditionsText("visa", lang) },
    },
    condiciones: {
      view: conditions,
      text: { heading: conditionsText("condiciones", lang), cancellation: conditionsText("cancelacion", lang) },
    },
    // REQ-11073 (pedido de ficha F1): con la cancelación ya en Condiciones, su nota no se repite aquí.
    "informacion-importante": { view: importantInfoView(f.notes, OPERATOR_AT_END ? null : f.operator /* REQ-11189: va al pie */, lang, { cancellationShown: !!f.cancellation?.tabla /* REQ-12422 */ || conditions.cancellation !== null }), heading: conditionsText("informacion", lang) },
    preguntas: { view: faqBlockView(f) },
    mila: { view: milaBlockView(f, i.whatsapp, i.prefill) },
    resenas: { view: reviewsBlockView(f, i.reviews.items, i.reviews.total), language: lang },
    "completa-tu-viaje": { view: completeTripBlockView(f, i.transport, i.kiwitaxi) },
    "otras-experiencias": { view: otherExperiencesBlockView(f, i.others.paid, i.others.free, { includePaid: i.others.includePaid }) },
    garantias: { view: guaranteesBlockView(f, { freetourGuarantees: flags.freetourGuarantees, providerGuarantees: flags.providerGuarantees, providerAnchor: i.providerAnchor ?? null }) }, // REQ-10889
  };
}

/** Orden de bloques, props de cada uno, plan y vista del panel: todo lo que `FichaView` y el panel necesitan. */
// REQ-10858
export function fichaPageViews(input: PageViewsInput): FichaPageViews {
  const i = { ...input, f: comoReferentes(input.f) }; // REQ-11464: también FAQ y panel
  const { f, flags } = i;
  const views = fichaViews(i);
  const faq = faqFor(f);
  const order = blocksFor(f, {
    reviews: views.resenas?.view?.items.length ?? 0,
    faq: faq.length,
    crossSell: views["completa-tu-viaje"]?.view ? views["completa-tu-viaje"].view.transport.length + (views["completa-tu-viaje"].view.affiliate ? 1 : 0) : 0,
    others: views["otras-experiencias"]?.view?.items.length ?? 0,
    milaEnabled: flags.milaEnabled,
    freetourFaqEnabled: flags.freetourFaqEnabled,
  });
  const plan = panelPlan(f, flags);
  const panel = panelView(f, plan, {
    visitorCountry: i.visitorCountry, fx: i.fx, whatsapp: i.whatsapp, prefill: i.prefill, milaEnabled: flags.milaEnabled, milaFreetour: flags.milaFreetour === true, cartEnabled: flags.cartEnabled,
    localCurrency: flags.localCurrency === true, // REQ-10874
  });
  return { order, views, plan, panel, faq };
}

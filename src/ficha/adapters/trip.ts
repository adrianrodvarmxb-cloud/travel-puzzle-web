/**
 * REQ-10779 · Ola 6: adaptador de viajes de agencia y Big Bus (`Trip`) → modelo común (plan §2). Los textos llegan ya
 * resueltos al idioma (quien lee aplica `translations`); las fotos llegan como URL pública (quien lee resuelve la llave
 * de R2); el formato de taxonomía y la vista del mapa también llegan por parámetro (DIP).
 * Reglas firmadas: decisión 1 (Big Bus y todo traslado caen en Traslados), 38 (operador discreto), 34 (una sola
 * cancelación: el primer tramo con reembolso íntegro, si no, el texto resumido), 12 (dificultad 1–5 ya revisada en
 * `difficultyLevel`), código Travel Puzzle visible, itinerario por día en circuitos. Sin neto (REQ-10636): solo precios
 * finales que ya están en la fila pública.
 */
import { idiomasSegunIncluye, lineasDeUnaCiudad, sinExtrasNoNombrados, sinGuiaEnEspanol } from "../lib/promesas"; // REQ-11964, REQ-11969
import { minimoPropio } from "../lib/correccion-agencia"; // REQ-12402
import { condicionDelDesde, textoCondicion, TEXTO_COTIZAR } from "@/trips/lib/condicion-desde";
import { porGrupo } from "../../trips/lib/pricing";
import { descripcionPropiaHtml } from "../lib/descripciones-propias"; // REQ-11744
import type { FichaLang, FichaModel, FichaOption, FichaSection } from "../lib/model";
import type { TaxonomyBlock } from "@/taxonomy/lib/block";
import type { FichaMapView } from "@/map/lib/city-pin";
import { operatorLine } from "../lib/operator";
import { tramosReembolso } from "@/trips/lib/tramos-reembolso"; // REQ-10915
import { granLujoConTabla, hoyMexico, vistaTabla } from "@/proveedores/lib/gran-lujo"; // REQ-12422
import { excepcionLinea, policyNote, policySummary, policyText, politicaConRespaldo, type CancellationPolicy } from "@/trips/lib/cancel-policy";
import { tripCopy } from "@/trips/lib/copy";
import { htmlToLines, htmlToText, sanitizeHtml } from "../lib/text";
import { infoDepartureTime } from "@/trips/lib/trip-facts";
import { childRange } from "@/trips/lib/minors"; // REQ-11166
import { multilineText } from "../lib/meeting-groups";
import { payOnSiteLines, tripAddons, type TripAddonTexts } from "../lib/trip-addons";
import { tripSeason } from "../lib/trip-season";
import { notasEnIdioma } from "../lib/notas-idioma";
import { conPasaporteMx, visaPorPaises } from "@/ficha/lib/visa-pais";

export const TRIP_PROVIDER = "propios";
/** Formatos de taxonomía que viven en la sección Traslados (decisión 1). */
export const TRANSFER_FORMATS = new Set(["transporte", "traslado"]);

export interface TripRow {
  id: string; slug: string; code: string; agencyId: string | null; kind: string; purchaseMode: string;
  /** REQ-11964: ciudades del programa. */
  cities?: unknown;
  durationDays: number | null; priceFrom: number | null; currency: string; priceNote: string;
  meetingPoints: unknown; hotelPickup: boolean | number; itinerary: unknown; includes: unknown; excludes: unknown;
  highlights: unknown; importantInfo: string; whatToBring: string; accessibility: string; difficultyLevel: number | null;
  languages: unknown; options: unknown; minNoticeHours: number; cancellation: unknown; endPoint: string;
  /** REQ-10898: mínimo de personas (dato del proveedor); opcional. */
  minPax?: number | null;
  maxPax?: number | null;
  /** REQ-10907: texto de visa del gestor (en español); opcional. */
  visaInfo?: string | null;
  /** REQ-11169: adicionales del viaje (precio público); opcional. */
  extras?: unknown;
  /** REQ-10598: disponibilidad guardada (vigencia, días, fechas cerradas); opcional. */
  availability?: unknown;
}

export interface TripInput {
  row: TripRow;
  /** Textos ya en el idioma pedido. */
  texts: { title: string; summary: string | null; description: string | null; /** REQ-11169: nombre y condición de cada extra, ya en el idioma. */ extras?: TripAddonTexts[]; /** REQ-10901: punto final ya en el idioma. */ endPoint?: string | null };
  /** Texto de la fila en el idioma pedido por su llave de `sourceStrings` («includes.0»); sin él, el español. */
  traducir?: (key: string, es: string) => string;
  gallery: { url: string; alt: string | null }[];
  /** Ciudad y país principales de la ficha (la primera ciudad del viaje). */
  city: { slug: string; name: string };
  country: { code: string; name: string };
  lang: FichaLang;
  taxonomy: TaxonomyBlock;
  /** Formato de `tripFormatDecision` (decide la sección). */
  format: string;
  map: FichaMapView | null;
  agencyName: string | null;
  /** REQ-10870: duración en las palabras del proveedor, ya en el idioma (la misma del marcado); opcional. */
  durationText?: string | null;
  /** REQ-10907: «Visa y requisitos» ya en el idioma; sin él, el texto en español de la fila. */
  visaInfo?: string | null;
  /** REQ-11473: todos los países del viaje (ISO); sin texto del gestor, la visa sale por país (pasaporte mexicano). */
  countries?: string[];
  /** REQ-10598: hoy (AAAA-MM-DD) para la ventana de la temporada; sin él, la fila «Temporada» no sale. */
  today?: string | null;
}

/** REQ-11473: el texto del gestor gana; sin él, los requisitos por país del viaje (pasaporte mexicano, con fuente). */
function tripVisa(i: TripInput): string[] {
  const propio = htmlToLines(i.visaInfo?.trim() ? i.visaInfo : (i.row.visaInfo ?? ""));
  return propio.length > 0 ? conPasaporteMx(propio, i.lang) : visaPorPaises(i.countries?.length ? i.countries : [i.country.code], i.lang);
}

const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => htmlToText(String(x ?? ""))).filter(Boolean) : []);
const level = (n: number | null): FichaModel["facts"]["difficulty"] => (n === 1 || n === 2 || n === 3 || n === 4 || n === 5 ? n : null);

interface RawOption { id?: unknown; name?: unknown; mode?: unknown; adult?: unknown; child?: unknown; childAgeMin?: unknown; childAgeMax?: unknown }
interface RawDay { title?: unknown; text?: unknown }
interface RawMeeting { name?: unknown; instructions?: unknown }

/** REQ-11465: Condiciones cuando el sin cargo depende de los servicios de la reserva (no se promete «gratis»). */
const CONDICIONES_ESPECIALES: Record<string, string> = {
  es: "La cancelación de esta experiencia depende de los servicios incluidos (vuelos, entradas o fechas especiales). Pregúntale a Mila por las condiciones de tu fecha antes de reservar.",
  en: "Cancellation for this experience depends on the services included (flights, tickets or special dates). Ask Mila about the conditions for your date before booking.",
  // REQ-12349
  pt: "O cancelamento desta experiência depende dos serviços incluídos (voos, ingressos ou datas especiais). Pergunte à Mila pelas condições da sua data antes de reservar.",
  fr: "L'annulation de cette expérience dépend des services inclus (vols, billets d'entrée ou dates spéciales). Demandez à Mila les conditions pour votre date avant de réserver.",
  de: "Die Stornierung dieses Erlebnisses hängt von den enthaltenen Leistungen ab (Flüge, Eintrittskarten oder besondere Termine). Fragen Sie Mila vor der Buchung nach den Bedingungen für Ihren Termin.",
  it: "La cancellazione di questa esperienza dipende dai servizi inclusi (voli, biglietti o date speciali). Chiedi a Mila le condizioni per la tua data prima di prenotare.",
};

// REQ-10890: «partial» y «none» salen con su texto real en el idioma de la ficha (`tripCopy`), nunca la clave interna
// («Cancelación: none» en SIN-01, revisión visual del PO del 26-11-2026); sin política, null y la línea no se muestra.
export function fichaCancellation(v: unknown, lang: FichaLang, ids: { tripId: string; agencyId: string | null } = { tripId: "", agencyId: null }): FichaModel["cancellation"] {
  const p = v as Partial<CancellationPolicy> | null;
  if (!p || typeof p !== "object" || !p.type) return null;
  const pol = politicaConRespaldo({ type: p.type, tiers: Array.isArray(p.tiers) ? p.tiers : [], note: typeof p.note === "string" ? p.note : undefined, noteEn: typeof p.noteEn === "string" ? p.noteEn : undefined }, ids); // REQ-11465
  const s = policySummary(pol);
  if (granLujoConTabla(ids.tripId)) { // REQ-12422
    const v = vistaTabla({ hoy: hoyMexico(), lang })!;
    return { hours: null, text: `${v.gratis}. ${v.despues}`, tabla: v };
  }
  // REQ-11331: con nota del proveedor, la nota completa va en Condiciones y junto al precio la etiqueta corta («Reembolso parcial…»).
  const note = policyNote(pol, lang);
  if (note && !pol.conditional /* REQ-11835: ese texto ya sale en los 6 idiomas, abajo */) return { hours: null, text: note, tag: policyText(s, tripCopy(lang)) };
  // REQ-10915: con más de un tramo, todos salen a la vista en «Condiciones», incluido el «sin cargo».
  const tramos = pol.type === "custom" ? tramosReembolso(pol.tiers, lang).map(({ plazo, reembolso }) => ({ plazo, reembolso })) : [];
  const [excepcion] = excepcionLinea(pol.excepcion, lang); // REQ-12393
  const tiers = { ...(tramos.length > 1 ? { tiers: tramos } : {}), ...(excepcion ? { excepcion } : {}) };
  if (s.kind === "free") return { hours: "hours" in s ? s.hours : s.days * 24, text: null, ...tiers };
  if (s.kind === "see") return { hours: null, text: CONDICIONES_ESPECIALES[lang] ?? CONDICIONES_ESPECIALES.en, tag: policyText(s, tripCopy(lang)) }; // REQ-11465
  return { hours: null, text: policyText(s, tripCopy(lang)), ...tiers };
}

/** «group» es el valor por omisión del gestor: sin ninguna opción privada no se promete tipo de grupo. */
// REQ-10935
function tipoDeGrupo(v: unknown): "private" | "mixed" | null {
  const modes = (Array.isArray(v) ? (v as RawOption[]) : []).map((o) => o.mode);
  if (!modes.includes("private")) return null;
  return modes.every((m) => m === "private") ? "private" : "mixed";
}

// REQ-10779
export function tripToFicha(i: TripInput): FichaModel {
  const r = i.row;
  // REQ-12431: lo que se ve sale traducido; las reglas de abajo (idioma del guía, horario, una sola ciudad) leen el español.
  const t = i.traducir ?? ((_: string, es: string) => es);
  const lineas = (campo: string, v: unknown, visibles: string[]) => {
    const enIdioma = new Map((Array.isArray(v) ? v : []).map((x, n) => [htmlToText(String(x ?? "")), htmlToText(t(`${campo}.${n}`, String(x ?? "")))]));
    return visibles.map((l) => enIdioma.get(l) || l);
  };
  const renglones = (campo: string, es: string) => htmlToLines(t(campo, es));
  const section: FichaSection = TRANSFER_FORMATS.has(i.format) ? "traslados" : "experiencias";
  const per = porGrupo(r.priceNote) ? "group" as const : "person" as const; // REQ-11962
  const condicion = typeof r.priceFrom === "number" ? condicionDelDesde(Array.isArray(r.options) ? r.options as RawOption[] : [], r.priceFrom) : null;
  const priceFor = typeof r.priceFrom !== "number" ? TEXTO_COTIZAR[i.lang] ?? TEXTO_COTIZAR.en // REQ-11963
    : condicion ? textoCondicion(condicion, i.lang) : null; // REQ-11967, REQ-11968
  const options: FichaOption[] = (Array.isArray(r.options) ? (r.options as RawOption[]) : [])
    .filter((o) => typeof o.id === "string" && typeof o.name === "string")
    .map((o) => ({
      id: String(o.id), name: htmlToText(t(`options.${String(o.id)}.name`, String(o.name))),
      price: typeof o.adult === "number" && o.adult > 0 ? { amount: o.adult, currency: r.currency, per } : null,
      transferIncluded: null, startTime: null,
    }));
  const days = (Array.isArray(r.itinerary) ? (r.itinerary as RawDay[]) : [])
    .map((d, n) => ({ day: n + 1, title: typeof d.title === "string" && d.title.trim() ? htmlToText(t(`itinerary.${n}.title`, d.title)) : null, text: htmlToText(typeof d.text === "string" ? t(`itinerary.${n}.text`, d.text) : "") }))
    .filter((d) => d.text);
  const puntos = (Array.isArray(r.meetingPoints) ? (r.meetingPoints as RawMeeting[]) : [])
    .map((m, n) => ({
      name: typeof m.name === "string" ? t(`meetingPoints.${n}.name`, m.name) : m.name, // REQ-12362
      instructions: typeof m.instructions === "string" ? t(`meetingPoints.${n}.instructions`, m.instructions) : m.instructions,
    }));
  const first = puntos[0];
  const meetingTitle = first ? [first.name, first.instructions].filter((x): x is string => typeof x === "string" && x.trim() !== "").map(htmlToText).join(" · ") || null : null;
  // REQ-11086 (homologación del pedido C3): nombre e instrucciones de los puntos de encuentro con sus renglones, para que
  // turnos o temporadas salgan como lista por temporada (`meetingGroups`), igual que Tangol; el texto no cambia.
  const meetingText = multilineText(puntos
    .map((m) => [m.name, m.instructions].filter((x): x is string => typeof x === "string" && x.trim() !== "").join("\n"))
    .filter(Boolean).join("\n\n"));
  // REQ-11166: la edad de niño solo sale de una opción con tarifa de niño del proveedor (sin ella no se inventa el 3–11).
  const endText = htmlToText(i.texts.endPoint ?? r.endPoint ?? "").trim(); // REQ-10901
  // REQ-11964: destacados e «Incluye» sin lo que un programa de una sola ciudad no puede cumplir.
  const deLaCiudad = (v: unknown) => lineasDeUnaCiudad(strs(v), Array.isArray(r.cities) ? strs(r.cities) : [], r.durationDays);
  const includes = sinExtrasNoNombrados(deLaCiudad(r.includes), (Array.isArray(r.options) ? (r.options as RawOption[]) : []).map((o) => String(o.name ?? ""))); // REQ-11972
  const languages = idiomasSegunIncluye(strs(r.languages).map((l) => l.toLowerCase()), includes); // REQ-11969
  // REQ-11836: Big Bus Londres y Mascate dicen «Edad de niño: se confirma al reservar»; el 3–11 es el relleno del esquema.
  const edadPorConfirmar = /edad de niño: se confirma/i.test(r.priceNote ?? "");
  const ages = options.length && !edadPorConfirmar ? (r.options as RawOption[]).map((o) => childRange({ child: typeof o.child === "number" ? o.child : null, infant: null, childAgeMin: o.childAgeMin as number, childAgeMax: o.childAgeMax as number })).find((x) => x !== null) ?? null : null;

  return {
    id: r.id, provider: TRIP_PROVIDER, externalRef: r.code, code: r.code, slug: r.slug, lang: i.lang, section,
    providerId: r.agencyId ?? null, // REQ-10889
    country: i.country, city: i.city,
    gallery: i.gallery.filter((g) => /^https?:\/\//.test(g.url)),
    title: htmlToText(i.texts.title),
    rating: null,
    taxonomy: sinGuiaEnEspanol(i.taxonomy, languages), // REQ-11969
    facts: {
      durationMinutes: r.durationDays && r.durationDays > 0 ? r.durationDays * 24 * 60 : null,
      durationText: i.durationText ?? null, // REQ-10870
      schedule: infoDepartureTime(r.importantInfo), // REQ-10898
      languages,
      season: tripSeason(r.availability, i.today, i.lang), // REQ-10598: solo si opera unos meses (opción B, 16-12-2026)
      difficulty: level(r.difficultyLevel),
      ages,
      minPax: typeof r.minPax === "number" && r.minPax > 0 ? r.minPax : null, // REQ-10898
      maxPax: typeof r.maxPax === "number" && r.maxPax > 0 ? r.maxPax : null, // REQ-10916
      group: tipoDeGrupo(r.options), // REQ-10935
    },
    brief: htmlToText(i.texts.summary) || null,
    highlights: lineas("highlights", r.highlights, deLaCiudad(r.highlights)),
    descriptionHtml: minimoPropio(descripcionPropiaHtml(TRIP_PROVIDER, r.code, i.lang), r.code, i.lang) ?? sanitizeHtml(/<[a-z][\s\S]*>/i.test(i.texts.description ?? "") ? i.texts.description : (i.texts.description ? `<p>${htmlToText(i.texts.description)}</p>` : null)),
    itinerary: days,
    includes: lineas("includes", r.includes, includes),
    excludes: [...lineas("excludes", r.excludes, strs(r.excludes)), ...payOnSiteLines(r.extras, { currency: r.currency, lang: i.lang, texts: i.texts.extras })], // REQ-10917
    meeting: i.map?.kind === "exact" ? { kind: "exact", lat: i.map.lat, lng: i.map.lng, title: meetingTitle }
      : i.map?.kind === "zone" ? { kind: "zone", lat: i.map.lat, lng: i.map.lng, radiusM: i.map.radiusM, title: meetingTitle }
      : { kind: "none", title: meetingTitle },
    meetingText, // REQ-11086
    hotelPickup: r.hotelPickup === true || r.hotelPickup === 1 ? true : r.hotelPickup === false || r.hotelPickup === 0 ? false : null, // REQ-10908
    price: typeof r.priceFrom === "number" && r.priceFrom > 0 ? { amount: r.priceFrom, currency: r.currency, per } : null,
    ...(priceFor ? { priceFor } : {}),
    options: options.length > 1 ? options : [],
    addons: tripAddons(r.extras, { currency: r.currency, texts: i.texts.extras }), // REQ-11169 (se ven solo con FICHA_ADDONS_ENABLED)
    whatToBring: renglones("whatToBring", r.whatToBring),
    visa: tripVisa(i), // REQ-10907 + REQ-11473 (el texto del gestor tal cual; sin él, por país; VISA_ENABLED no cambia)
    requirements: renglones("accessibility", r.accessibility),
    cancellation: fichaCancellation(r.cancellation, i.lang, { tripId: r.id, agencyId: r.agencyId ?? null }), // REQ-10890, REQ-11465
    // REQ-10901: el punto final ya no va como nota suelta: va al bloque 11 («Termina en» o «Regresa al mismo punto»).
    notes: i.traducir && i.lang !== "es"
      ? [...notasEnIdioma(htmlToLines(r.importantInfo), renglones("importantInfo", r.importantInfo)), ...(r.priceNote ? notasEnIdioma([htmlToText(r.priceNote)], [htmlToText(t("priceNote", r.priceNote))]) : [])]
      : [...htmlToLines(r.importantInfo), ...(r.priceNote ? [htmlToText(r.priceNote)] : [])],
    endPoint: endText ? { text: endText, lat: null, lng: null } : null, // REQ-10901 (los viajes no traen coordenadas del final)
    operator: operatorLine(r.agencyId ?? TRIP_PROVIDER, i.agencyName),
    booking: { mode: r.purchaseMode === "buy" ? "purchase" : "request", chargedBy: "travelpuzzle", leadHours: r.minNoticeHours > 0 ? r.minNoticeHours : null },
  };
}

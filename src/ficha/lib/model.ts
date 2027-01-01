/**
 * REQ-10776 · Ficha única, ola 6 (plan `docs/plan-ficha-unica-2026-11.md`, §2 y §3; decisión 2, REQ-10581; decisión 3,
 * REQ-10582). Modelo común de la ficha: lo que cualquier proveedor tiene que entregar para que la plantilla de 21
 * bloques lo pinte sin saber de proveedores. Un adaptador por proveedor (`src/ficha/adapters/`) produce este modelo;
 * los lectores (página, Mila, correo, reserva, buscador) lo consumen.
 *
 * Reglas del modelo:
 * - Solo datos públicos: nunca neto, comisión, teléfonos ni correos del operador (REQ-10540, marca blanca).
 * - Si falta el dato, va `null` o `[]`: el bloque se oculta; nunca «N/D» (plan §3).
 * - Textos ya en el idioma pedido (`lang`); nada de `Intl` en el cliente (INC-001).
 * - Puro: solo tipos. La validación vive en `src/ficha/schemas/ficha.ts`.
 */
import type { EdadPermitida } from "./edad-permitida"; // REQ-11775
import type { TipGuide } from "@/tours/lib/tip-guide";

export type FichaLang = "es" | "en" | "pt" | "fr" | "de" | "it";

/** Decisión 1: la sección del sitio a la que pertenece el producto. */
export type FichaSection = "experiencias" | "traslados";

/** Cómo se reserva (decisión 7 y plan: cuatro controles intercambiables) y quién cobra. */
export type BookingMode = "calendar" | "purchase" | "request" | "advisor";
export type ChargedBy = "travelpuzzle" | "provider" | "none";

export interface FichaPlace { slug: string; name: string }
export interface FichaCountry { code: string; name: string }

export interface FichaMedia { url: string; alt: string | null }

export interface FichaRating {
  /** Nota pública (1–5) o null si el proveedor no la da o no se muestra (decisión 18). */
  value: number | null;
  count: number;
  /** Decisión 16: solo con 4.9 y 180 reseñas. */
  favorite: boolean;
}

export interface FichaTerm { slug: string; label: string }
export interface FichaTaxonomy { tipo: FichaTerm | null; temas: FichaTerm[]; atributos: FichaTerm[] }

export interface FichaKeyFacts {
  durationMinutes: number | null;
  /** REQ-10870: la duración en las palabras del proveedor, ya en el idioma («24–48 h» de Big Bus); si viene, manda sobre los minutos. */
  durationText?: string | null;
  /** Texto corto de horarios («09:00 y 07:15»), ya en el idioma. */
  schedule: string | null;
  /** Códigos ISO de idioma del guía. */
  languages: string[];
  season: string | null;
  /** Decisión 12: escala 1–5. */
  difficulty: 1 | 2 | 3 | 4 | 5 | null;
  /** Edades de niño e infante tal como las da el proveedor. */
  ages: { childFrom: number; childTo: number; /** REQ-10646: edades de bebé del proveedor (Tangol InfFrom–InfTo). */ infantFrom?: number; infantTo?: number } | null;
  /** REQ-11775: edad que el proveedor permite según su texto; `ages` ya viene recortada a ella. */
  allowedAge?: EdadPermitida | null;
  /** REQ-10898: mínimo de personas para que el servicio se confirme (dato del proveedor); null = no lo dice. */
  minPax?: number | null;
  /** REQ-10935: máximo de personas y tipo de grupo (solo si hay opción privada). */
  maxPax?: number | null;
  group?: "private" | "mixed" | null;
}

export type FichaMeeting =
  | { kind: "exact"; lat: number; lng: number; title: string | null }
  | { kind: "zone"; lat: number; lng: number; radiusM: number; title: string | null }
  | { kind: "none"; title: string | null };

export interface FichaPrice { amount: number; currency: string; per: "person" | "group" | "total"; /** REQ-11925: hay opciones de otro precio: «Desde». */ from?: boolean; /** REQ-12334: cupo cuando el precio es por grupo. */ upTo?: number }

export interface FichaOption {
  id: string;
  name: string;
  price: FichaPrice | null;
  /** null = el proveedor no lo dice. */
  transferIncluded: boolean | null;
  startTime: string | null;
}

/** REQ-10881 (ola 12): tipo de adicional del proveedor (plan §8 bis). */
export type FichaAddonKind =
  | "transfer"
  | "single-room"
  | "half-board"
  | "full-board"
  | "internal-flight"
  | "extension"
  | "extra-night"
  | "optional"
  | "date-surcharge"
  | "other";

/** REQ-10881 (ola 12): adicional a precio FINAL público; sin neto ni margen (eso nunca entra al modelo). */
export interface FichaAddon {
  id: string;
  kind: FichaAddonKind;
  /** Nombre ya en el idioma de la ficha. */
  name: string;
  /** Precio final con su moneda; null = sin precio confirmado (no se muestra). */
  price: FichaPrice | null;
  /** Temporada (AAAA-MM-DD); null = todo el año. Sin las dos fechas claras no se publica. */
  season: { from: string; to: string } | null;
  /** Nota al cliente (en vuelos internos, la cláusula de deslinde; obligatoria para que salga). */
  note: string | null;
  /** REQ-10913: obligatorio (se suma al precio cuando aplica su condición, p. ej. cena de gala del 24 y 31 dic). */
  required?: boolean;
  /** REQ-10913: cuándo aplica, en el idioma de la ficha (fecha, horario de vuelo, día de la semana…); null = siempre. */
  condition?: string | null;
  /** REQ-10913: «a consultar»: el proveedor lo cobra pero no da monto fijo; se muestra sin precio en vez de ocultarse. */
  quote?: boolean;
  /** REQ-11169: el monto es el mínimo («desde») porque varía por temporada, hotel o salida. */
  from?: boolean;
}

export interface FichaCancellation {
  /** Horas de anticipación para cancelar sin cargo; null si no se conocen. Una sola por ficha (decisión 34). */
  hours: number | null;
  text: string | null;
  /** REQ-11331: etiqueta corta junto al precio cuando `text` es una nota larga del proveedor; opcional. */
  tag?: string | null;
  /** REQ-12422: Gran Lujo, línea corta y ventana con fechas y montos (textos ya armados). */
  tabla?: import("@/proveedores/lib/gran-lujo").VistaTabla;
  /** REQ-10915: los tramos de reembolso del producto, ya en el idioma de la ficha. Opcional. */
  tiers?: { plazo: string; reembolso: string }[];
  /** REQ-12393: excepción del acuerdo, ya en el idioma de la ficha. */
  excepcion?: string;
}

export interface FichaItineraryDay { day: number; title: string | null; text: string }

export interface FichaBooking {
  mode: BookingMode;
  chargedBy: ChargedBy;
  /** Horas de anticipación mínima para reservar; null si no aplica. */
  leadHours: number | null;
}

export interface FichaModel {
  id: string;
  provider: string;
  /** Identificador del proveedor (externalId de Tour o ref del viaje). */
  externalRef: string;
  /** REQ-10889: id del proveedor u operador para los datos por proveedor (`providerId` de Tour o `agencyId` del viaje); opcional. */
  providerId?: string | null;
  /** Código Travel Puzzle cuando existe (viajes); null en tours. */
  code: string | null;
  slug: string | null;
  lang: FichaLang;
  section: FichaSection;

  // 1 Migas
  country: FichaCountry;
  city: FichaPlace;
  // 2 Galería
  gallery: FichaMedia[];
  // 3 Título, calificación y marca
  title: string;
  rating: FichaRating | null;
  // 4 Taxonomía
  taxonomy: FichaTaxonomy;
  // 5 Datos clave
  facts: FichaKeyFacts;
  // 6 «En breve»
  brief: string | null;
  // 7 Lo más destacado
  highlights: string[];
  // 8 Descripción (HTML saneado del proveedor)
  descriptionHtml: string | null;
  // 9 Itinerario
  itinerary: FichaItineraryDay[];
  // 10 Incluye / No incluye
  includes: string[];
  excludes: string[];
  // 11 Punto de encuentro
  meeting: FichaMeeting;
  /** REQ-11071 (pedido de ficha C3): el texto del punto de encuentro con sus renglones (por temporada); opcional. */
  meetingText?: string | null;
  /** REQ-10908: el proveedor recoge en el hotel (true), no (false) o no lo dice (null/ausente); el bloque 11 lo dice. */
  hotelPickup?: boolean | null;
  // 12 Opciones y precios
  price: FichaPrice | null;
  /** REQ-11967, REQ-11968: a qué grupo o temporada corresponde el precio, ya en el idioma. */
  priceFor?: string;
  options: FichaOption[];
  /** REQ-10881 (ola 12, REQ-10636): adicionales del proveedor a precio final; opcional para no romper a quien arma el modelo. */
  addons?: FichaAddon[];
  /**
   * REQ-10921 (paridad con la plantilla vieja, REQ-10911): guía de propina de un free tour (cómo funciona, sugerido del
   * destino y consejos; `tours/lib/tip-guide.ts`), ya en el idioma. Solo en fichas sin precio; opcional: null o ausente = no sale.
   */
  tipGuide?: TipGuide | null;
  // 13 Antes de ir
  whatToBring: string[];
  /** REQ-10907: «Visa y requisitos» del proveedor, renglón por renglón y sin cambiar su texto; opcional ([] o ausente = no sale). */
  visa?: string[];
  requirements: string[];
  // 14 Condiciones
  cancellation: FichaCancellation | null;
  // 15 Información importante
  notes: string[];
  /** REQ-10901 (bloque 11): dónde termina el servicio, ya en el idioma; coordenadas solo si el proveedor las da. null = no lo dice. */
  endPoint?: { text: string; lat: number | null; lng: number | null } | null;
  /** Línea «Opera en destino: …» (decisión 38); null si no se muestra. */
  operator: string | null;
  // Panel
  booking: FichaBooking;
}

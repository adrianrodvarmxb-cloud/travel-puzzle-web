/**
 * REQ-11163 · carrito en servidor (decisión 24, REQ-10602; plan de ficha única, ola 10). Reglas puras e inmutables:
 * la ficha solo manda referencia, fecha, personas y tipo; el precio lo pone el servidor desde el catálogo
 * (`PricedPiece`), nunca el cliente. La pieza «por cotizar» entra sin monto (decisión 23). FREETOUR no entra desde la
 * ficha. Un carrito solo lo lee su dueño (huella de su cookie). La lectura y escritura en base van en `cart/repository`.
 */
import { z } from "zod";
import { motivoCarrito } from "./combinable";
import { eventoDeLinea, type EventoDeLinea } from "./evento";
import { carriesMinor, guardianMissingText, guardianRecord, parseGuardianRecord, type GuardianRecord } from "@/trips/lib/guardian";

export const MAX_LINES = 30;
export const FREETOUR = "freetour";

export type LineKind = "experiencia" | "traslado";

/** `guardian`: REQ-11410, casilla del padre, madre o tutor (obligatoria con menores; no se guarda tal cual, ver `minorGuardian`). */
export interface AddInput { ref: string; date: string; adults: number; children: number; kind: LineKind; guardian?: boolean; /** REQ-11723: opción y adicionales del viaje, por id (el precio lo pone el servidor). */ optionId?: string; addonIds?: string[] }

/** REQ-11737: foto, enlace y operador de la ficha para la pantalla del carrito. Un dato raro se descarta; las líneas viejas no lo traen. */
export const fichaDeLinea = z.object({
  path: z.string().regex(/^\/(?:tours|viajes)(?:\/[a-z0-9-]+){1,2}$/).max(240),
  image: z.string().regex(/^(?:https:\/\/|\/(?!\/))\S+$/).max(600).optional().catch(undefined),
  operator: z.string().min(1).max(120).optional().catch(undefined),
  dias: z.number().int().min(2).max(120).optional().catch(undefined), // REQ-12398: solo viajes de varios días
});
export type FichaDeLinea = z.infer<typeof fichaDeLinea>;

/** Lo que el servidor resuelve del catálogo para una referencia. */
/** `amount` = total de la línea para las personas pedidas (lo calcula el servidor). */
export interface PricedPiece { provider: string; title: string; quote: boolean; amount: number | null; currency: string | null; /** REQ-11650: ISO-2 del país de la ficha */ country?: string; /** REQ-11723 */ city?: string; /** REQ-11737 */ ficha?: FichaDeLinea; /** REQ-11738: horario que cobra su operador en su página (segundo pago). */ evento?: EventoDeLinea }

export interface ServerCartLine extends Omit<AddInput, "guardian"> {
  provider: string; title: string; quote: boolean; amount: number | null; currency: string | null; addedAt: string;
  /** REQ-11724: lo elegido, para volver a calcular el precio al autorizar. Sin `addonIds` la línea es vieja (precio «desde») y no se cobra. */
  addonIds?: string[];
  /** REQ-11410: confirmación del tutor guardada con la pieza (texto, idioma, canal y hora); solo si lleva menores. */
  minorGuardian?: GuardianRecord;
  /** REQ-11650: país de la pieza (ISO-2) para «Visa y requisitos» del viaje; las líneas viejas no lo traen. */
  country?: string;
  /** REQ-11723: ciudad de la pieza, para los complementos de «Arma tu viaje»; las líneas viejas no la traen. */
  city?: string;
  ficha?: FichaDeLinea;
  /** REQ-11738 */
  evento?: EventoDeLinea;
}

/**
 * `version`: el JSON de líneas tal como se leyó de la base (escritura condicionada, REQ-11163). Sin `version` el
 * carrito es nuevo y solo se inserta si no existe; con `version` solo se escribe si nadie lo cambió desde la lectura.
 */
export interface ServerCart { id: string; ownerHash: string; lines: ServerCartLine[]; version?: string }

export class ServerCartError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServerCartError";
  }
}

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
});

const addSchema = z.object({
  ref: z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/),
  date: isoDay,
  adults: z.number().int().min(1).max(20),
  children: z.number().int().min(0).max(20).default(0),
  kind: z.enum(["experiencia", "traslado"]).default("experiencia"),
  guardian: z.boolean().default(false), // REQ-11410
  optionId: z.string().min(1).max(80).optional(), // REQ-11723
  addonIds: z.array(z.string().min(1).max(80)).max(20).optional(),
});

// REQ-11163 REQ-11410
export function parseAddInput(raw: unknown): { ok: true; value: AddInput } | { ok: false; error: string } {
  const r = addSchema.safeParse(raw);
  if (!r.success) return { ok: false, error: "Datos de la pieza inválidos." };
  const { ref, date, adults, children, kind, guardian, optionId, addonIds } = r.data;
  // REQ-11410: con menores, la confirmación del padre, madre o tutor es obligatoria.
  if (carriesMinor({ children }) && !guardian) return { ok: false, error: guardianMissingText("es") };
  return { ok: true, value: { ref, date, adults, children, kind, ...(children > 0 ? { guardian } : {}), ...(optionId ? { optionId } : {}), ...(addonIds?.length ? { addonIds } : {}) } };
}

// REQ-11163
export function emptyServerCart(id: string, ownerHash: string): ServerCart {
  return { id, ownerHash, lines: [] };
}

/** Agrega o actualiza (misma pieza y mismo día = se cambian las personas, no se duplica). */
// REQ-11163 REQ-11186 REQ-11410
export function addLine(cart: ServerCart, addInput: AddInput, piece: PricedPiece, addedAt: string, lang = "es"): ServerCart {
  const { guardian: confirmed, ...input } = addInput;
  // REQ-11410: con menores, la confirmación queda en la línea con la hora del alta.
  const minorGuardian = guardianRecord(input, { confirmed: confirmed === true, lang, channel: "arma-tu-viaje", at: new Date(addedAt) });
  if (piece.provider === FREETOUR && !piece.evento) throw new ServerCartError("Esta pieza no se agrega desde la ficha.");
  const priced = piece.quote || piece.amount === null || piece.currency === null
    ? { quote: true, amount: null, currency: null }
    : { quote: false, amount: piece.amount, currency: piece.currency };
  const line: ServerCartLine = { ...input, addonIds: input.addonIds ?? [] /* REQ-11724 */, provider: piece.provider, title: piece.title, ...priced, addedAt, ...(minorGuardian ? { minorGuardian } : {}), ...(piece.country ? { country: piece.country } : {}), ...(piece.city ? { city: piece.city } : {}), ...(piece.ficha ? { ficha: piece.ficha } : {}), ...(piece.evento ? { evento: piece.evento } : {}) }; // REQ-11650 REQ-11723 REQ-11737 REQ-11738
  const i = cart.lines.findIndex((l) => l.ref === input.ref && l.date === input.date);
  if (i >= 0) {
    const lines = cart.lines.slice();
    lines[i] = { ...line, addedAt: cart.lines[i].addedAt };
    return { ...cart, lines };
  }
  // REQ-11186: un proveedor no combinable (p. ej. Extime, cláusula 1.7) no comparte carrito con otros proveedores.
  // REQ-11660: y respeta el tope de piezas por proveedor (Extime: una), con el aviso en el idioma del viajero.
  const noCombina = motivoCarrito(cart.lines.map((l) => l.provider), piece.provider, lang);
  if (noCombina) throw new ServerCartError(noCombina);
  if (cart.lines.length >= MAX_LINES) throw new ServerCartError(`El viaje admite hasta ${MAX_LINES} piezas.`);
  return { ...cart, lines: [...cart.lines, line] };
}

// REQ-11163
export function removeLine(cart: ServerCart, ref: string, date: string): ServerCart {
  return { ...cart, lines: cart.lines.filter((l) => !(l.ref === ref && l.date === date)) };
}

/** Carrito ajeno no se lee: la huella del dueño debe coincidir completa (comparación sin salida temprana). */
// REQ-11163
export function canRead(cart: ServerCart | null, ownerHash: string): boolean {
  if (!cart || !ownerHash || ownerHash.length !== cart.ownerHash.length) return false;
  let diff = 0;
  for (let i = 0; i < ownerHash.length; i++) diff |= ownerHash.charCodeAt(i) ^ cart.ownerHash.charCodeAt(i);
  return diff === 0;
}

/** Totales por moneda: `amount` es el total de la línea para sus personas, ya calculado por el servidor. */
// REQ-11163
export function totalsByCurrency(lines: readonly ServerCartLine[]): { totals: Record<string, number>; quotes: number } {
  const totals: Record<string, number> = {};
  let quotes = 0;
  for (const l of lines) {
    if (l.quote || l.amount === null || l.currency === null) { quotes++; continue; }
    totals[l.currency] = (totals[l.currency] ?? 0) + l.amount;
  }
  return { totals, quotes };
}

/** Itinerario por día: fechas en orden y, dentro del día, en orden de agregado. */
// REQ-11163
export function itineraryByDay(lines: readonly ServerCartLine[]): { date: string; lines: ServerCartLine[] }[] {
  const byDay = new Map<string, ServerCartLine[]>();
  for (const l of lines) byDay.set(l.date, [...(byDay.get(l.date) ?? []), l]);
  return [...byDay.keys()].sort().map((date) => ({
    date,
    lines: byDay.get(date)!.slice().sort((a, b) => a.addedAt.localeCompare(b.addedAt)),
  }));
}

const storedLine = z.object({
  ref: z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/),
  date: isoDay,
  adults: z.number().int().min(1).max(20),
  children: z.number().int().min(0).max(20),
  kind: z.enum(["experiencia", "traslado"]),
  provider: z.string().min(1),
  title: z.string(),
  quote: z.boolean(),
  amount: z.number().nonnegative().nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/).nullable(),
  addedAt: z.string().min(1),
  // REQ-11410: un registro del tutor que no cuadra se descarta (la línea sigue).
  minorGuardian: z.unknown().optional().transform((v) => parseGuardianRecord(v) ?? undefined),
  country: z.string().regex(/^[A-Z]{2}$/).optional().catch(undefined), // REQ-11650: un país raro se descarta (la línea sigue)
  city: z.string().min(1).max(120).optional().catch(undefined), // REQ-11723
  ficha: fichaDeLinea.optional().catch(undefined), // REQ-11737
  evento: eventoDeLinea.optional().catch(undefined), // REQ-11738
  optionId: z.string().min(1).max(80).optional(), // REQ-11724: si no cuadra, la línea se descarta (nunca se cobra otra opción)
  addonIds: z.array(z.string().min(1).max(80)).max(20).optional(),
});

/**
 * Lee las líneas guardadas en base (columna JSON de `ServerCart`). Una línea que no pasa el esquema, de FREETOUR sin
 * su horario o repetida se descarta y se cuenta (regla 8 del blindaje: un registro malo no tumba la página); nunca más de `MAX_LINES`.
 */
// REQ-11163
export function parseStoredLines(raw: string | null | undefined): { lines: ServerCartLine[]; dropped: number } {
  let data: unknown;
  try { data = JSON.parse(raw ?? "[]"); } catch { return { lines: [], dropped: 1 }; }
  if (!Array.isArray(data)) return { lines: [], dropped: 1 };
  const lines: ServerCartLine[] = [];
  let dropped = 0;
  for (const item of data) {
    const r = storedLine.safeParse(item);
    if (!r.success || (r.data.provider === FREETOUR && !r.data.evento) || lines.length >= MAX_LINES
      || lines.some((l) => l.ref === r.data.ref && l.date === r.data.date)) { dropped++; continue; }
    const { minorGuardian, ...rest } = r.data;
    const l: ServerCartLine = minorGuardian ? { ...rest, minorGuardian } : rest;
    lines.push(l.quote || l.amount === null || l.currency === null ? { ...l, quote: true, amount: null, currency: null } : l);
  }
  return { lines, dropped };
}

/** Huella del dueño válida: SHA-256 en hexadecimal (64 caracteres), igual que el CHECK de la migración 0038. */
// REQ-11163
export function isOwnerHash(s: string): boolean {
  return /^[0-9a-f]{64}$/.test(s);
}

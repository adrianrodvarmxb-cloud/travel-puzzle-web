/**
 * REQ-11223…11225 · REQ-10936 (anexo 4B.2): adicionales del proveedor que el viajero elige en el panel de reserva de un
 * viaje de agencia, como en GetYourGuide y Viator (se marcan al reservar y el total se recalcula).
 * - Elegibles: los opcionales (no obligatorios). Con precio público entran al total; «a consultar» se pueden pedir y no
 *   suman (el asesor los cotiza).
 * - Obligatorios: no se suman solos porque su condición (fechas, vuelos, hotel) no se puede comprobar aquí; salen como
 *   aviso «Puede aplicar». Los recargos por fecha que sí se pueden calcular ya están en el calendario (REQ-3454).
 * - Un adicional con temporada solo se ofrece si la fecha elegida cae dentro.
 * - Precio PÚBLICO (final) en la moneda del viaje; nunca neto ni margen.
 * Puro: sin base, sin `fetch`, sin `process.env`.
 */
import { isPreviewHost } from "@/ficha/lib/flags";

export interface TripExtraRecord {
  id?: string; name: string; price: number; perPerson?: boolean; required?: boolean; condition?: string; quote?: boolean; from?: boolean;
  season?: { from: string; to: string };
}
export interface AddonTexts { name?: string | null; condition?: string | null }

export interface AddonChoice {
  id: string; name: string;
  /** null = «a consultar» (se puede pedir; no suma). */
  price: number | null;
  perPerson: boolean; from: boolean; condition: string | null;
}
export interface AddonNotice { id: string; name: string; condition: string | null }

const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const inSeason = (date: string | null | undefined, season: TripExtraRecord["season"]) =>
  !season || !date || (date >= season.from && date <= season.to);

/** Elegibles y avisos de un viaje; mismo id que la ficha (`tripAddons`: `id` o `x<i>`). */
// REQ-11223
export function addonChoices(extras: unknown, o: { texts?: AddonTexts[]; date?: string | null } = {}): { choices: AddonChoice[]; notices: AddonNotice[] } {
  const choices: AddonChoice[] = [];
  const notices: AddonNotice[] = [];
  if (!Array.isArray(extras)) return { choices, notices };
  extras.forEach((raw, i) => {
    if (!raw || typeof raw !== "object") return;
    const x = raw as TripExtraRecord;
    const t = o.texts?.[i];
    const name = s(t?.name) || s(x.name);
    if (!name || (x as { kind?: unknown }).kind === "pay-on-site") return; // REQ-10917: se paga allá, no se elige
    const id = s(x.id) || `x${i}`;
    const condition = s(t?.condition) || s(x.condition) || null;
    if (x.required === true) { notices.push({ id, name, condition }); return; }
    if (!inSeason(o.date, x.season)) return;
    const amount = typeof x.price === "number" && Number.isFinite(x.price) && x.price > 0 ? x.price : null;
    choices.push({ id, name, price: x.quote === true ? null : amount, perPerson: x.perPerson !== false, from: x.from === true, condition });
  });
  return { choices, notices };
}

/** Los elegidos, válidos y sin repetir, en el orden del viaje (un id desconocido se ignora). */
// REQ-11224
export function pickedAddons(choices: AddonChoice[], ids: readonly string[]): AddonChoice[] {
  const want = new Set(ids);
  return choices.filter((c) => want.has(c.id));
}

/** Suma de los elegidos con precio: por persona × (adultos + niños); por grupo, una vez. Infantes no pagan adicionales. */
// REQ-11224
export function addonsTotal(picked: AddonChoice[], pax: { adults: number; children: number }): number {
  const people = Math.max(0, pax.adults) + Math.max(0, pax.children);
  return picked.reduce((sum, c) => sum + (c.price === null ? 0 : c.perPerson ? c.price * people : c.price), 0);
}

/** Línea para el equipo, los correos y Mila: «Habitación individual (desde USD 372 por persona); Vuelo interno (a consultar)». */
// REQ-11225
export function addonsLine(picked: AddonChoice[], money: (n: number) => string): string {
  return picked.map((c) => {
    if (c.price === null) return `${c.name} (a consultar)`;
    return `${c.name} (${c.from ? "desde " : ""}${money(c.price)} ${c.perPerson ? "por persona" : "por grupo"})`;
  }).join("; ");
}

export const ADDONS_NOTE_PREFIX = "Adicionales elegidos: ";

/** Lee la línea de adicionales de las notas internas, sin nada más de las notas (Mila no ve notas internas). */
// REQ-11225
export function addonsFromNotes(notes: string | null | undefined): string | null {
  const line = (notes ?? "").split("\n").find((l) => l.startsWith(ADDONS_NOTE_PREFIX));
  const v = line ? line.slice(ADDONS_NOTE_PREFIX.length).trim() : "";
  return v || null;
}

/**
 * REQ-11226: se lee de `FICHA_ADDONS_ENABLED` (no es una variable nueva: el Worker llegó al tope de 128 variables de
 * texto de Cloudflare, error 10055). "true" = solo la ficha, como hasta hoy (panel, calendario y Arma tu viaje como
 * hoy); "panel-preview" = además panel, puntito y Arma tu viaje solo en `*.workers.dev` y localhost (humo y OK visual);
 * "panel" = además en producción. Encendido, lo elegido suma al estimado y a la retención en tarjeta.
 */
// REQ-11226
export function addonsPickOn(value: string | undefined | null, host: string | null | undefined): boolean {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "panel") return true;
  if (v === "panel-preview") return isPreviewHost(host);
  return false;
}

/**
 * REQ-11169 · Ola 12 (cruce de adicionales de los 7 proveedores de carga manual, 10-12-2026): los «extras» que guarda un
 * viaje de agencia pasan a la ficha única como adicionales (`FichaAddon`, REQ-10881/REQ-10913). Hasta hoy solo los leía
 * la plantilla vieja; la ficha única los dejaba fuera y los suplementos solo vivían como texto en «Información importante».
 * - Precio ya público (final), en la moneda del viaje; nunca neto ni margen (el registro no los trae y aquí no entran).
 * - `perPerson: false` = por reserva → «por grupo». `quote` = «a consultar» (sin monto). `from` = «desde».
 * - Los textos traducidos llegan por parámetro (mismo índice que `extras.<i>.name` / `.condition` de las traducciones;
 *   la nota, de `notas-adicionales.ts`, REQ-12443).
 * Puro: sin base, sin `fetch`, sin `process.env`.
 */
import { addonFromRecord } from "./addons";
import type { FichaAddon, FichaAddonKind } from "./model";

const KINDS: readonly FichaAddonKind[] = ["transfer", "single-room", "half-board", "full-board", "internal-flight", "extension", "extra-night", "optional", "date-surcharge", "other"];

export interface TripAddonTexts { name?: string | null; condition?: string | null; note?: string | null }

const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

const PAY_ON_SITE = "pay-on-site";
const PAY_LABEL: Record<string, string> = { es: "Se paga en destino", en: "Paid locally", pt: "Pago no destino", fr: "À payer sur place", de: "Vor Ort zu zahlen", it: "Da pagare in loco" };

// REQ-10917: impuestos, entradas o propinas que el viajero paga allá; con monto solo si el proveedor lo da (price > 0).
export function payOnSiteLines(extras: unknown, o: { currency: string; lang: string; texts?: TripAddonTexts[] }): string[] {
  if (!Array.isArray(extras)) return [];
  return extras.flatMap((raw, i) => {
    const x = (raw ?? {}) as Record<string, unknown>;
    const name = s(o.texts?.[i]?.name) || s(x.name);
    if (x.kind !== PAY_ON_SITE || !name) return [];
    const amount = typeof x.price === "number" && x.price > 0 ? ` (${o.currency} ${x.price})` : "";
    return [`${PAY_LABEL[o.lang] ?? PAY_LABEL.en}: ${name}${amount}`];
  });
}

// REQ-11169
export function tripAddons(extras: unknown, o: { currency: string; texts?: TripAddonTexts[] }): FichaAddon[] {
  if (!Array.isArray(extras)) return [];
  const out: FichaAddon[] = [];
  extras.forEach((raw, i) => {
    if (!raw || typeof raw !== "object") return;
    const x = raw as Record<string, unknown>;
    if (x.kind === PAY_ON_SITE) return; // REQ-10917: no se vende; sale en «No incluye»
    const t = o.texts?.[i];
    const name = s(t?.name) || s(x.name);
    if (!name) return;
    const kind = typeof x.kind === "string" && (KINDS as readonly string[]).includes(x.kind) ? x.kind : "optional";
    const quote = x.quote === true;
    const amount = typeof x.price === "number" && Number.isFinite(x.price) && x.price > 0 ? x.price : null;
    const a = addonFromRecord({
      id: s(x.id) || `x${i}`,
      kind,
      name,
      price: !quote && amount !== null ? { amount, currency: o.currency, per: x.perPerson === false ? "group" : "person" } : null,
      season: x.season ?? null,
      note: s(t?.note) || (x.note ?? null), // REQ-12443
      required: x.required,
      condition: s(t?.condition) || s(x.condition) || null,
      quote,
      from: x.from,
    });
    if (a) out.push(a);
  });
  return out;
}

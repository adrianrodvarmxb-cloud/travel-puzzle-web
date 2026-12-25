/**
 * REQ-11163 · carrito en servidor, PR 3 de 4 (ola 10, decisión 24). Puro.
 * - `parseCartRequest`: lo que manda la ficha (qué ficha, referencia, fecha, personas). Nunca un precio.
 * - `pricedPieceFrom`: el precio de la línea lo pone el servidor desde la ficha recién leída del catálogo, con la misma
 *   regla del botón «Agregar a mi viaje» (REQ-10855): sin precio o sin cobro en línea = «por cotizar», sin monto.
 * - Cookie del dueño: `<id del carrito>.<secreto>`; en base solo se guarda la huella SHA-256 del secreto.
 */
import { z } from "zod";
import type { FichaModel } from "@/ficha/lib/model";
import type { PanelPlan } from "@/ficha/lib/panel-plan";
import { referenciaFicha } from "@/ficha/lib/whatsapp-context";
import { PRECIO_SIN_COBRO_EN_LINEA } from "@/ficha/lib/panel-view";
import { parseAddInput, type AddInput, type PricedPiece } from "./server-store";

export const CART_COOKIE = "tp_carrito";
/** 30 días: el viaje se arma con calma, pero el carrito no vive para siempre en el navegador. */
export const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export type FichaSource = "tour" | "viaje";

export interface CartRequest { source: FichaSource; slug: string; lang: "es" | "en"; input: AddInput }

const locator = z.object({
  source: z.enum(["tour", "viaje"]),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,159}$/),
  lang: z.enum(["es", "en"]).default("es"),
});

/** La referencia de la ficha (`code` del viaje o `<proveedor>-<id>`) va en minúsculas para compararla sin depender de mayúsculas. */
// REQ-11163
export function normalRef(ref: string): string {
  return ref.trim().toLowerCase();
}

// REQ-11163
export function parseCartRequest(raw: unknown): { ok: true; value: CartRequest } | { ok: false; error: string } {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const loc = locator.safeParse(body);
  if (!loc.success) return { ok: false, error: "No se reconoce la experiencia." };
  const ref = typeof body.ref === "string" ? normalRef(body.ref) : body.ref;
  const add = parseAddInput({ ...body, ref });
  if (!add.ok) return add;
  return { ok: true, value: { ...loc.data, input: add.value } };
}

/**
 * Día ya pasado en TODAS las zonas horarias: el viajero al oeste de UTC (México, UTC-6) en la noche sigue en «hoy»
 * aunque en UTC ya sea mañana, así que se compara contra el día de UTC-12 (la zona más atrasada).
 */
// REQ-11163
export function isPastDay(day: string, now: Date): boolean {
  return day < new Date(now.getTime() - 12 * 3600_000).toISOString().slice(0, 10);
}

/**
 * Precio de la línea desde la ficha. `proveedorId` = id del directorio (`Proveedor.id`) ya resuelto por la raíz del
 * dominio (en un viaje de carga manual, el proveedor de su `agencyId`). Devuelve null si la referencia no es la de
 * esa ficha (la ficha cambió o la petición está armada a mano).
 */
// REQ-11163
export function pricedPieceFrom(
  f: Pick<FichaModel, "title" | "price" | "code" | "provider" | "externalRef"> & { country?: FichaModel["country"]; city?: FichaModel["city"] },
  plan: Pick<PanelPlan, "chargeCurrency">,
  input: Pick<AddInput, "ref" | "adults" | "children">,
  proveedorId: string,
  /** REQ-11723: en un viaje de agencia, el precio de su fecha, opción y adicionales (`precioViaje`). */
  viaje?: { amount: number | null; detalle: string; currency?: string } | null,
): PricedPiece | null {
  if (normalRef(referenciaFicha(f)) !== normalRef(input.ref)) return null;
  const p = f.price;
  const pais = (f.country?.code ?? "").trim().toUpperCase(); // REQ-11650
  const country = /^[A-Z]{2}$/.test(pais) ? { country: pais } : {};
  const lugar = { ...country, ...(f.city?.name?.trim() ? { city: f.city.name.trim() } : {}) }; // REQ-11723
  const title = `${f.title}${viaje?.detalle ?? ""}`;
  // REQ-11458 (PO, 17 dic 2026, opción 1): con precio fijo, la línea lleva su monto aunque no se cobre en línea; el
  // itinerario lo muestra en pesos finales + moneda del proveedor. Reversible con la bandera.
  const quote = !p || !(p.amount > 0) || (!PRECIO_SIN_COBRO_EN_LINEA && plan.chargeCurrency === null);
  if (quote || viaje?.amount === null) return { provider: proveedorId, title, quote: true, amount: null, currency: null, ...lugar };
  if (viaje) return { provider: proveedorId, title, quote: false, amount: viaje.amount, currency: viaje.currency ?? p.currency, ...lugar };
  // Sin regla de menores del proveedor, el menor paga como adulto (REQ-11166).
  const people = input.adults + input.children;
  if (p.upTo && people > p.upTo) return { provider: proveedorId, title, quote: true, amount: null, currency: null, ...lugar }; // REQ-12334
  const amount = p.per === "person" ? Math.round(p.amount * people * 100) / 100 : p.amount;
  return { provider: proveedorId, title, quote: false, amount, currency: p.currency, ...lugar };
}

const COOKIE = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/;

/** Lee la cookie del dueño; malformada = sin carrito (se crea uno nuevo al agregar). */
// REQ-11163
export function parseCartCookie(value: string | null | undefined): { id: string; secret: string } | null {
  const m = value ? COOKIE.exec(value.trim()) : null;
  return m ? { id: m[1], secret: m[2] } : null;
}

// REQ-11163
export function cartCookieHeader(id: string, secret: string, secure = true): string {
  return `${CART_COOKIE}=${id}.${secret}; Path=/; Max-Age=${CART_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** Valor de una cookie en la cabecera `Cookie`. */
// REQ-11163
export function readCookie(header: string | null | undefined, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

/**
 * REQ-11430 (decisión 44, REQ-10621) · Orquesta la lectura del carrito para Mila. Todo llega por parámetro (DIP).
 * - `carritoParaMila`: lo que responde `/api/agente/carrito?codigo=…` (solo lectura, nunca escribe).
 * - `codigoDelDueno`: el código de lectura del carrito del visitante (su cookie), para el botón «Revisar mi viaje con Mila».
 * Mila ve lo mismo que el viajero en «Tu viaje por día» (título, día, personas, precio del servidor o «por cotizar» y
 * total por moneda); nunca el proveedor (id interno), netos ni márgenes.
 */
import { itineraryByDay, totalsByCurrency, type ServerCart } from "./lib/server-store";
import { itineraryView } from "./lib/itinerary-view";
import { codigoLectura, leerCodigoLectura } from "./lib/mila";
import { parseCartCookie } from "./lib/priced-piece";
import type { FxRates } from "@/trips/lib/money";

export interface CarritoMilaDeps {
  enabled: boolean;
  repo: { loadForReader(id: string, prefijo: string): Promise<ServerCart | null>; load(id: string, ownerHash: string): Promise<ServerCart | null> };
  sha256(text: string): Promise<string>;
  /** REQ-11458: tipo de cambio para dar a Mila los mismos pesos finales que ve el viajero; sin él, como antes. */
  fx?: () => Promise<FxRates | null>;
}

/** REQ-12538: lo que cobra su operador también lo ve; se le dice que va aparte y no lleva `slug` (delataría la marca). */
const PAGO_APARTE = "Se paga aparte, en su propia página de reserva; no se cobra junto con lo demás.";

// REQ-11430
export async function carritoParaMila(deps: CarritoMilaDeps, codigo: string | null): Promise<{ status: number; body: unknown }> {
  if (!deps.enabled) return { status: 404, body: { error: "not_found" } };
  const c = leerCodigoLectura(codigo);
  if (!c) return { status: 200, body: { ok: false, motivo: "sin_codigo" } };
  const cart = await deps.repo.loadForReader(c.id, c.prefijo);
  const lines = cart?.lines ?? [];
  if (lines.length === 0) return { status: 200, body: { ok: false, motivo: "vacio" } };
  const v = itineraryView({ ok: true, lines, days: itineraryByDay(lines), ...totalsByCurrency(lines) }, "es", deps.fx ? await deps.fx().catch(() => null) : null); // REQ-11458
  return {
    status: 200,
    body: {
      ok: true,
      piezas: v.days.flatMap((d) => d.items.map((i) => ({ ...(i.segundo ? { pagoAparte: i.segundo.eur ? PAGO_APARTE : "Free tour: se reserva en su propia página, sin costo al reservar." /* REQ-12539 */ } : { slug: i.ref }), fecha: i.date, dia: d.label, titulo: i.title, personas: i.people, precio: i.quote ? null : i.sub ? `${i.price} · ${i.sub}` : i.price, /* REQ-11458 */ porCotizar: i.quote }))),
      total: v.totals,
      porCotizar: v.quotes,
    },
  };
}

// REQ-11430
export async function codigoDelDueno(deps: CarritoMilaDeps, cookie: string | null): Promise<string | null> {
  if (!deps.enabled) return null;
  const c = parseCartCookie(cookie);
  if (!c) return null;
  const hash = await deps.sha256(c.secret);
  const cart = await deps.repo.load(c.id, hash);
  return cart?.lines.length ? codigoLectura(c.id, hash) : null;
}

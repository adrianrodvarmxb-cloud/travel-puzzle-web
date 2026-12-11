/**
 * REQ-11163 · carrito en servidor, PR 3 de 4: lo que hace la ruta `/api/arma-tu-viaje/carrito` (orquesta, no calcula).
 * Todo llega por parámetro (DIP): base (`repo`), lectura de la ficha, cruce de agencia a proveedor, huella, azar y reloj.
 * Con CART_ADD_ENABLED apagada responde 404 y no toca la base. Solo el dueño (cookie) lee o cambia su carrito.
 */
import { addLine, emptyServerCart, itineraryByDay, removeLine, ServerCartError, totalsByCurrency, type ServerCart } from "./lib/server-store";
import { cartCookieHeader, isPastDay, parseCartCookie, parseCartRequest, pricedPieceFrom, type FichaSource } from "./lib/priced-piece";
import type { FichaModel } from "@/ficha/lib/model";
import type { PanelPlan } from "@/ficha/lib/panel-plan";

export interface CarritoDeps {
  enabled: boolean;
  repo: { load(id: string, ownerHash: string): Promise<ServerCart | null>; save(cart: ServerCart, now: string): Promise<void> };
  /** Ficha publicada y su plan de panel (mismas banderas que la página); null si no existe o no se arma. */
  ficha(source: FichaSource, slug: string, lang: "es" | "en"): Promise<{ ficha: FichaModel; plan: PanelPlan } | null>;
  /** `Proveedor.id` del directorio para una agencia de carga manual; null si no hay. */
  proveedorDeAgencia(agencyId: string): Promise<string | null>;
  sha256(text: string): Promise<string>;
  randomId(): string;
  randomSecret(): string;
  now(): Date;
  secureCookie?: boolean;
}

export interface CarritoResponse { status: number; body: unknown; setCookie?: string }

const view = (cart: ServerCart | null) => {
  const lines = cart?.lines ?? [];
  return { ok: true, lines, days: itineraryByDay(lines), ...totalsByCurrency(lines) };
};

async function owned(deps: CarritoDeps, cookie: string | null): Promise<{ id: string; secret: string; hash: string; cart: ServerCart | null } | null> {
  const c = parseCartCookie(cookie);
  if (!c) return null;
  const hash = await deps.sha256(c.secret);
  return { ...c, hash, cart: await deps.repo.load(c.id, hash) };
}

// REQ-11163
export async function getCarrito(deps: CarritoDeps, cookie: string | null): Promise<CarritoResponse> {
  if (!deps.enabled) return { status: 404, body: null };
  const o = await owned(deps, cookie);
  return { status: 200, body: view(o?.cart ?? null) };
}

/** Proveedor del directorio: tour = su `providerId`; viaje = el proveedor de su agencia (o «propios» si es de Travel Puzzle). */
async function proveedorId(deps: CarritoDeps, source: FichaSource, f: FichaModel): Promise<string> {
  if (source === "tour") return (f.providerId ?? f.provider).trim().toLowerCase();
  if (!f.providerId) return f.provider;
  return (await deps.proveedorDeAgencia(f.providerId)) ?? f.providerId;
}

// REQ-11163 REQ-11186
export async function postCarrito(deps: CarritoDeps, cookie: string | null, raw: unknown): Promise<CarritoResponse> {
  if (!deps.enabled) return { status: 404, body: null };
  const req = parseCartRequest(raw);
  if (!req.ok) return { status: 400, body: { ok: false, error: req.error } };
  const { input } = req.value;
  const now = deps.now();
  if (isPastDay(input.date, now)) return { status: 400, body: { ok: false, error: "Elige una fecha a partir de hoy." } };
  const found = await deps.ficha(req.value.source, req.value.slug, req.value.lang);
  if (!found) return { status: 404, body: { ok: false, error: "Esta experiencia ya no está disponible." } };
  const piece = pricedPieceFrom(found.ficha, found.plan, input, await proveedorId(deps, req.value.source, found.ficha));
  if (!piece) return { status: 409, body: { ok: false, error: "La experiencia cambió; recarga la página." } };

  let o = await owned(deps, cookie);
  let setCookie: string | undefined;
  if (!o || !o.cart) {
    // Cookie ausente, ajena o de un carrito que ya no existe: carrito nuevo con cookie nueva.
    const id = deps.randomId();
    const secret = deps.randomSecret();
    const hash = await deps.sha256(secret);
    o = { id, secret, hash, cart: emptyServerCart(id, hash) };
    setCookie = cartCookieHeader(id, secret, deps.secureCookie !== false);
  }
  try {
    const next = addLine(o.cart!, input, piece, now.toISOString());
    await deps.repo.save(next, now.toISOString());
    return { status: 200, body: view(next), setCookie };
  } catch (e) {
    if (e instanceof ServerCartError) return { status: 409, body: { ok: false, error: e.message } };
    throw e;
  }
}

// REQ-11163
export async function deleteCarritoLine(deps: CarritoDeps, cookie: string | null, raw: unknown): Promise<CarritoResponse> {
  if (!deps.enabled) return { status: 404, body: null };
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const ref = typeof b.ref === "string" ? b.ref.trim().toLowerCase() : "";
  const date = typeof b.date === "string" ? b.date : "";
  const o = await owned(deps, cookie);
  if (!o?.cart) return { status: 200, body: view(null) };
  const next = removeLine(o.cart, ref, date);
  if (next.lines.length !== o.cart.lines.length) await deps.repo.save(next, deps.now().toISOString());
  return { status: 200, body: view(next) };
}

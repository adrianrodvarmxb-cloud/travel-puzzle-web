/**
 * REQ-11163 · carrito en servidor, PR 3 de 4: lo que hace la ruta `/api/arma-tu-viaje/carrito` (orquesta, no calcula).
 * Todo llega por parámetro (DIP): base (`repo`), lectura de la ficha, cruce de agencia a proveedor, huella, azar y reloj.
 * Con CART_ADD_ENABLED apagada responde 404 y no toca la base. Solo el dueño (cookie) lee o cambia su carrito.
 */
import { addLine, emptyServerCart, itineraryByDay, removeLine, ServerCartError, totalsByCurrency, type AddInput, type PricedPiece, type ServerCart } from "./lib/server-store";
import { cartCookieHeader, isPastDay, parseCartCookie, parseCartRequest, pricedPieceFrom, type FichaSource } from "./lib/priced-piece";
import { precioTangol } from "./lib/precio-tangol";
import type { TangolRates } from "@/tangol/lib/schemas";
import { precioViaje, type ViajeConPrecio } from "./lib/precio-viaje";
import { leerPeticionEvento, piezaDeEvento, type EventoLeido, type PeticionEvento } from "./lib/evento"; // REQ-11738
import type { FichaModel } from "@/ficha/lib/model";
import type { PanelPlan } from "@/ficha/lib/panel-plan";
import { tripPath } from "@/trips/lib/public";

export interface CarritoDeps {
  enabled: boolean;
  /** `save` es escritura condicionada: false = otra petición cambió el carrito desde la lectura (se relee y reintenta). */
  repo: { load(id: string, ownerHash: string): Promise<ServerCart | null>; save(cart: ServerCart, now: string): Promise<boolean> };
  /** Ficha publicada y su plan de panel (mismas banderas que la página); null si no existe o no se arma. */
  ficha(source: FichaSource, slug: string, lang: "es" | "en"): Promise<{ ficha: FichaModel; plan: PanelPlan; /** REQ-11723: viaje de agencia con sus opciones, fechas y adicionales. */ viaje?: ViajeConPrecio; /** REQ-12391: tarifas en vivo de un tour de Tangol (null = no contestó). */ tangol?: TangolRates | null } | null>;
  /** REQ-11738: horario de un tour que cobra su operador, leído en vivo; null si no existe o esos pagos están apagados. */
  evento(p: PeticionEvento): Promise<EventoLeido | null>;
  /** `Proveedor.id` del directorio para una agencia de carga manual; null si no hay. */
  proveedorDeAgencia(agencyId: string): Promise<string | null>;
  sha256(text: string): Promise<string>;
  randomId(): string;
  randomSecret(): string;
  now(): Date;
  secureCookie?: boolean;
}

/** Intentos de escritura ante dos peticiones a la vez antes de pedir que se reintente (REQ-11163). */
export const SAVE_ATTEMPTS = 3;
const BUSY = { status: 409, body: { ok: false, error: "Tu carrito se está actualizando; intenta de nuevo." } } as const;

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
async function proveedorId(deps: Pick<CarritoDeps, "proveedorDeAgencia">, source: FichaSource, f: FichaModel): Promise<string> {
  if (source === "tour") return (f.providerId ?? f.provider).trim().toLowerCase();
  if (!f.providerId) return f.provider;
  return (await deps.proveedorDeAgencia(f.providerId)) ?? f.providerId;
}

/** La pieza con el precio de hoy. La usan el alta en el carrito y la autorización de la tarjeta: un solo cálculo. */
// REQ-11724 REQ-11723
export async function piezaVigente(
  deps: Pick<CarritoDeps, "ficha" | "proveedorDeAgencia">, p: { source: FichaSource; slug: string; lang: "es" | "en"; input: Omit<AddInput, "kind"> }, now: Date,
): Promise<PricedPiece | "no_existe" | "fecha" | "cambio"> {
  const found = await deps.ficha(p.source, p.slug, p.lang);
  if (!found) return "no_existe";
  // REQ-11723: un viaje de agencia se cobra al precio de su fecha, con la opción y los adicionales elegidos.
  const precio = found.viaje ? precioViaje(found.viaje, p.input, now) : found.tangol !== undefined ? precioTangol(found.tangol, p.input, now) /* REQ-12391 */ : null;
  if (precio && !precio.ok) return precio.motivo;
  const pieza = pricedPieceFrom(found.ficha, found.plan, p.input, await proveedorId(deps, p.source, found.ficha), precio);
  if (!pieza) return "cambio";
  // REQ-11737: la ruta corta redirige sola a la definitiva de la ficha.
  const path = p.source === "viaje" ? tripPath({ slug: p.slug, countries: pieza.country ? [pieza.country] : [] }) : `/tours/${p.slug}`;
  const image = found.ficha.gallery[0]?.url;
  const dias = Math.ceil((found.ficha.facts?.durationMinutes ?? 0) / 1440); // REQ-12398
  return { ...pieza, ficha: { path, ...(image ? { image } : {}), ...(found.ficha.operator ? { operator: found.ficha.operator } : {}), ...(dias > 1 ? { dias } : {}) } };
}

const falla = (status: number, error: string): CarritoResponse => ({ status, body: { ok: false, error } });
const AGOTADA = "Esta experiencia ya no está disponible.", PASADA = "Elige una fecha a partir de hoy.";
type Pedido = { input: AddInput; piece: PricedPiece; lang: "es" | "en" };

/** Lo que manda la ficha: el precio sale de la ficha recién leída. */
async function deFicha(deps: CarritoDeps, raw: unknown, now: Date): Promise<Pedido | CarritoResponse> {
  const req = parseCartRequest(raw);
  if (!req.ok) return falla(400, req.error);
  if (isPastDay(req.value.input.date, now)) return falla(400, PASADA);
  const piece = await piezaVigente(deps, req.value, now);
  if (piece === "no_existe") return falla(404, AGOTADA);
  if (piece === "fecha") return falla(400, "Esa fecha no está disponible. Elige otra.");
  if (piece === "cambio") return falla(409, "La experiencia cambió; recarga la página.");
  return { input: req.value.input, piece, lang: req.value.lang };
}

/** REQ-11738: lo que manda la página de reserva de un horario; precio, fecha y lugares salen del operador, en vivo. */
async function deEvento(deps: CarritoDeps, p: PeticionEvento, now: Date): Promise<Pedido | CarritoResponse> {
  const e = await deps.evento(p);
  if (!e) return falla(404, AGOTADA);
  const r = piezaDeEvento(e, p);
  if (r === "sin_lugar") return falla(409, "Ya no hay lugar para esas personas en ese horario.");
  if (r === "directo") return falla(409, "Este tour se reserva directo en su página.");
  return isPastDay(r.input.date, now) ? falla(400, PASADA) : { ...r, lang: p.lang };
}

// REQ-11163 REQ-11186 REQ-11738
export async function postCarrito(deps: CarritoDeps, cookie: string | null, raw: unknown): Promise<CarritoResponse> {
  if (!deps.enabled) return { status: 404, body: null };
  const now = deps.now();
  const ev = leerPeticionEvento(raw);
  if (ev === "invalida") return falla(400, "No se reconoce el horario.");
  const pedido = ev ? await deEvento(deps, ev, now) : await deFicha(deps, raw, now);
  if ("status" in pedido) return pedido;
  const { input, piece, lang } = pedido;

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
    let cart: ServerCart | null = o.cart;
    for (let i = 0; i < SAVE_ATTEMPTS && cart; i++) {
      const next = addLine(cart, input, piece, now.toISOString(), lang); // REQ-11410: idioma del texto del tutor
      if (await deps.repo.save(next, now.toISOString())) return { status: 200, body: view(next), setCookie };
      // Otra petición escribió primero: se relee el carrito y se vuelve a aplicar la pieza sobre lo nuevo.
      cart = await deps.repo.load(o.id, o.hash);
    }
    return BUSY;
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
  let cart = o?.cart ?? null;
  for (let i = 0; i < SAVE_ATTEMPTS; i++) {
    if (!o || !cart) return { status: 200, body: view(null) };
    const next = removeLine(cart, ref, date);
    if (next.lines.length === cart.lines.length) return { status: 200, body: view(next) };
    if (await deps.repo.save(next, deps.now().toISOString())) return { status: 200, body: view(next) };
    cart = await deps.repo.load(o.id, o.hash);
  }
  return BUSY;
}

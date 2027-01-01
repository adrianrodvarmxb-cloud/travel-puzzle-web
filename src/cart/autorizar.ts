/**
 * REQ-11701 (dictamen de Consulta Legal 21-12-2026): lo que hace la ruta `/api/arma-tu-viaje/autorizar` al pulsar
 * «Autorizar y pagar mi viaje». Orquesta, no calcula; todo llega por parámetro. Con CART_CHECKOUT_ON apagada: 404.
 * Cada autorización usa un cliente de Stripe propio, así la tarjeta del viaje nunca se mezcla con otras compras.
 */
import { hoyMexico, textoTabla, vistaTabla, type VistaTabla } from "@/proveedores/lib/gran-lujo"; // REQ-12423
import type { GranLujoEnCarrito } from "./lib/politica-viaje";
import { z } from "zod";
import { autorizacionViaje, type AutorizacionViaje } from "./lib/autorizacion-viaje";
import { paramsSesionAutorizacion } from "./lib/sesion-autorizacion";
import type { ServerCartLine } from "./lib/server-store";
import type { CartItem } from "./lib/item";
import { CART_LANGS, type CartLang } from "./lib/copy";
import type { CodigoError } from "./lib/pago-copy";

/** Versión del texto legal que ve el cliente (condición 5): una pieza por autorización (REQ-12398). Cambia cuando cambie el texto. */
export const TEXTO_AUTORIZACION_VERSION = "2027-01-01";

export interface NuevaAutorizacion {
  folio: string; cartId: string; email: string; userId: string | null; stripeCustomerId: string; setupSessionId: string;
  textoVersion: string; idioma: string; autorizacion: AutorizacionViaje;
  /** Nombre del servicio por pieza, para la lista que ve el cliente y los correos. */
  servicios: Record<string, string>;
  /** Personas de cada pieza al autorizar: es lo que se le pide a su prestador (el carrito puede cambiar después). */
  personas: Record<string, { adults: number; children: number }>;
  /** A nombre de quién se le pide cada pieza a su prestador. */
  titular: { nombre: string; apellidos: string };
  /** REQ-12529: ruta de la ficha de cada pieza (para el itinerario); no entra en la huella de lo autorizado. */
  fichas?: Record<string, string>;
}

export interface AutorizarDeps {
  enabled: boolean;
  carrito(cookie: string | null): Promise<{ id: string; lines: ServerCartLine[] } | null>;
  /** Alta para cobrar (candado de publicación) y un prestador al que hoy sí se le pide y se le cobra solo. */
  puedeCobrar(provider: string): Promise<boolean>;
  /** Piezas de este carrito que ya están en un viaje autorizado (o pagadas): no se autorizan dos veces. */
  yaAutorizadas(cartId: string): Promise<string[]>;
  /** Nombre del prestador como lo ve el cliente («opera …»). */
  nombreProveedor(provider: string): string;
  aMxn(amount: number, currency: string): number;
  /** REQ-11724: el precio de hoy de esa línea, con su opción y adicionales; null = no se puede cobrar en línea ahora. */
  montoVigente(line: ServerCartLine): Promise<{ amount: number; currency: string } | null>;
  /** Política de cancelación de la ficha de esa línea; null si no se puede leer (entonces no se autoriza la pieza). */
  politica(line: ServerCartLine, idioma: CartLang): Promise<string | GranLujoEnCarrito | null>;
  /** REQ-12423: día de hoy (ISO) para la tabla de Gran Lujo. */
  hoy?: () => string;
  crearCliente(email: string): Promise<string>;
  crearSesion(params: Record<string, string>): Promise<{ id: string; url: string }>;
  guardar(a: NuevaAutorizacion): Promise<void>;
  folio(): string;
  /** Enlace firmado del viaje: ahí vuelve de Stripe y ahí quita un servicio o su tarjeta (condición 7). */
  urlReserva(folio: string): Promise<string>;
  baseUrl: string;
}

const nombre = z.string().trim().min(1).max(80);
const Body = z.object({ nombre, apellidos: nombre, email: z.string().trim().email().max(200), idioma: z.enum(CART_LANGS).default("es"), huella: z.string().max(64), itemId: z.string().min(1).max(120) });

export const idDeLinea = (l: Pick<ServerCartLine, "ref" | "date">) => `${l.ref}|${l.date}`;

type Piezas = Pick<NuevaAutorizacion, "autorizacion" | "servicios" | "personas">;
type Precios = Record<string, { amount: number; currency: string }>;
type Pieza = { item: CartItem; servicio: string; personas: Piezas["personas"][string]; tabla?: VistaTabla };

async function piezasPorAutorizar(deps: AutorizarDeps, cart: { id: string; lines: ServerCartLine[] }, idioma: CartLang): Promise<Pieza[]> {
  const ya = new Set(await deps.yaAutorizadas(cart.id));
  const piezas: Pieza[] = [];
  for (const l of cart.lines) {
    const id = idDeLinea(l);
    if (ya.has(id) || l.evento /* REQ-11738: la cobra su operador */ || l.quote || l.amount == null || !l.currency || !(await deps.puedeCobrar(l.provider))) continue;
    const regla = await deps.politica(l, idioma);
    const price = regla ? await deps.montoVigente(l) : null; // REQ-11724: nunca el monto guardado al agregar
    if (!regla || !price) continue;
    let politica: string, tabla: VistaTabla | undefined;
    if (typeof regla === "string") politica = regla.trim().replace(/\.$/, ""); // los correos ya cierran la frase
    else { // REQ-12423: Gran Lujo, con la fecha de llegada y el monto de hoy
      const totalMxn = deps.aMxn(price.amount, price.currency);
      const v = vistaTabla({ hoy: deps.hoy?.() ?? hoyMexico(), llegada: l.date, totalMxn, personas: l.adults + l.children, lang: idioma });
      if (!v) continue;
      tabla = v;
      politica = textoTabla(v);
    }
    if (!politica) continue;
    piezas.push({
      item: { id, providerId: l.provider, chargedBy: deps.nombreProveedor(l.provider), date: l.date, price, cancellationPolicy: { text: politica } } as unknown as CartItem,
      servicio: l.title, personas: { adults: l.adults, children: l.children }, ...(tabla ? { tabla } : {}),
    });
  }
  return piezas;
}

/** REQ-12398: cada pieza se autoriza sola, con su propio folio y su propia tarjeta. */
const autorizacionDe = (deps: AutorizarDeps, x: Pieza): Piezas => ({
  autorizacion: autorizacionViaje([x.item], (m) => deps.aMxn(m.amount, m.currency)), servicios: { [x.item.id]: x.servicio }, personas: { [x.item.id]: x.personas },
});

/** Huella de lo que vio el cliente (pieza, monto, prestador, fecha y política). Si algo cambió, no se autoriza. */
async function huellaDe(p: Piezas): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([TEXTO_AUTORIZACION_VERSION, p])));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface PiezaAutorizable { itemId: string; montoMxn: number; politica: string; huella: string; /** REQ-12423 */ tabla?: VistaTabla }
export interface ResumenAutorizacion {
  piezas: PiezaAutorizable[];
  /** REQ-11724: precio de hoy por pieza, para que el carrito enseñe el mismo monto que se autoriza. */
  precios: Precios;
}

/** Condición 1: lo que el cliente ve antes de pulsar el botón. null = no hay nada que autorizar. */
// REQ-11701 REQ-12398
export async function resumenAutorizacion(deps: AutorizarDeps, cookie: string | null, idioma: CartLang): Promise<ResumenAutorizacion | null> {
  const cart = deps.enabled ? await deps.carrito(cookie) : null;
  if (!cart || cart.lines.length === 0) return null;
  const r: ResumenAutorizacion = { piezas: [], precios: {} };
  for (const x of await piezasPorAutorizar(deps, cart, idioma)) {
    const p = autorizacionDe(deps, x), l = p.autorizacion.lineas[0];
    if (!l) continue; // sin monto cierto
    r.piezas.push({ itemId: l.itemId, montoMxn: l.montoMxn, politica: l.politica, huella: await huellaDe(p), ...(x.tabla ? { tabla: x.tabla } : {}) });
    r.precios[l.itemId] = x.item.price;
  }
  return r.piezas.length ? r : null;
}

const no = (status: number, codigo: CodigoError) => ({ status, body: { ok: false, codigo } });

// REQ-11701
export async function autorizarViaje(
  deps: AutorizarDeps, cookie: string | null, raw: unknown, userId: string | null,
): Promise<{ status: number; body: unknown }> {
  if (!deps.enabled) return { status: 404, body: null };
  const b = Body.safeParse(raw);
  if (!b.success) return no(400, "datos");
  const cart = await deps.carrito(cookie);
  const lines = cart?.lines.filter((l) => idDeLinea(l) === b.data.itemId) ?? []; // REQ-12398: solo la pieza de su botón
  if (!cart || lines.length === 0) return no(409, "cambio");
  const [x] = await piezasPorAutorizar(deps, { id: cart.id, lines }, b.data.idioma);
  const p = x && autorizacionDe(deps, x);
  if (!p?.autorizacion.lineas.length) return no(409, "sin_piezas");
  if ((await huellaDe(p)) !== b.data.huella) return no(409, "cambio");

  const folio = deps.folio();
  const successUrl = `${await deps.urlReserva(folio)}&nuevo=1`; // REQ-12398: al volver de Stripe basta su tarjeta en el carrito
  const customer = await deps.crearCliente(b.data.email);
  const sesion = await deps.crearSesion(paramsSesionAutorizacion({
    customer, folio, totalMxn: p.autorizacion.totalMxn, version: TEXTO_AUTORIZACION_VERSION, idioma: b.data.idioma,
    successUrl, cancelUrl: `${deps.baseUrl}/arma-tu-viaje`,
  }));
  await deps.guardar({ folio, cartId: cart.id, email: b.data.email, userId, stripeCustomerId: customer, setupSessionId: sesion.id, textoVersion: TEXTO_AUTORIZACION_VERSION, idioma: b.data.idioma, titular: { nombre: b.data.nombre, apellidos: b.data.apellidos }, ...(lines[0].ficha ? { fichas: { [b.data.itemId]: lines[0].ficha.path } } : {}), ...p });
  return { status: 200, body: { ok: true, url: sesion.url, folio } };
}

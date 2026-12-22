/**
 * REQ-11701 (dictamen de Consulta Legal 21-12-2026): lo que hace la ruta `/api/arma-tu-viaje/autorizar` al pulsar
 * «Autorizar y pagar mi viaje». Orquesta, no calcula; todo llega por parámetro. Con CART_CHECKOUT_ON apagada: 404.
 * Cada autorización usa un cliente de Stripe propio, así la tarjeta del viaje nunca se mezcla con otras compras.
 */
import { z } from "zod";
import { autorizacionViaje, type AutorizacionViaje } from "./lib/autorizacion-viaje";
import { paramsSesionAutorizacion } from "./lib/sesion-autorizacion";
import type { ServerCartLine } from "./lib/server-store";
import type { CartItem } from "./lib/item";
import { CART_LANGS, type CartLang } from "./lib/copy";
import type { CodigoError } from "./lib/pago-copy";

/** Versión del texto legal que ve el cliente (condición 5). Cambia cuando cambie el texto. */
export const TEXTO_AUTORIZACION_VERSION = "2026-12-21";

export interface NuevaAutorizacion {
  folio: string; cartId: string; email: string; userId: string | null; stripeCustomerId: string; setupSessionId: string;
  textoVersion: string; idioma: string; autorizacion: AutorizacionViaje;
  /** Nombre del servicio por pieza, para la lista que ve el cliente y los correos. */
  servicios: Record<string, string>;
  /** Personas de cada pieza al autorizar: es lo que se le pide a su prestador (el carrito puede cambiar después). */
  personas: Record<string, { adults: number; children: number }>;
  /** A nombre de quién se le pide cada pieza a su prestador. */
  titular: { nombre: string; apellidos: string };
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
  politica(line: ServerCartLine, idioma: CartLang): Promise<string | null>;
  crearCliente(email: string): Promise<string>;
  crearSesion(params: Record<string, string>): Promise<{ id: string; url: string }>;
  guardar(a: NuevaAutorizacion): Promise<void>;
  folio(): string;
  /** Enlace firmado del viaje: ahí vuelve de Stripe y ahí quita un servicio o su tarjeta (condición 7). */
  urlReserva(folio: string): Promise<string>;
  baseUrl: string;
}

const nombre = z.string().trim().min(1).max(80);
const Body = z.object({ nombre, apellidos: nombre, email: z.string().trim().email().max(200), idioma: z.enum(CART_LANGS).default("es"), huella: z.string().max(64) });

export const idDeLinea = (l: Pick<ServerCartLine, "ref" | "date">) => `${l.ref}|${l.date}`;

type Piezas = Pick<NuevaAutorizacion, "autorizacion" | "servicios" | "personas">;
type Precios = Record<string, { amount: number; currency: string }>;

async function piezasPorAutorizar(deps: AutorizarDeps, cart: { id: string; lines: ServerCartLine[] }, idioma: CartLang): Promise<{ p: Piezas; precios: Precios }> {
  const ya = new Set(await deps.yaAutorizadas(cart.id));
  const piezas: CartItem[] = [];
  const servicios: Piezas["servicios"] = {};
  const personas: Piezas["personas"] = {};
  const precios: Precios = {};
  for (const l of cart.lines) {
    const id = idDeLinea(l);
    if (ya.has(id) || l.evento /* REQ-11738: la cobra su operador */ || l.quote || l.amount == null || !l.currency || !(await deps.puedeCobrar(l.provider))) continue;
    const politica = (await deps.politica(l, idioma))?.trim().replace(/\.$/, ""); // los correos ya cierran la frase
    const price = politica ? await deps.montoVigente(l) : null; // REQ-11724: nunca el monto guardado al agregar
    if (!politica || !price) continue;
    precios[id] = price;
    servicios[id] = l.title;
    personas[id] = { adults: l.adults, children: l.children };
    piezas.push({ id, providerId: l.provider, chargedBy: deps.nombreProveedor(l.provider), date: l.date, price, cancellationPolicy: { text: politica } } as unknown as CartItem);
  }
  return { p: { autorizacion: autorizacionViaje(piezas, (m) => deps.aMxn(m.amount, m.currency)), servicios, personas }, precios };
}

/** Huella de la lista que vio el cliente (piezas, montos, prestadores, fechas y políticas). Si algo cambió, no se autoriza. */
async function huellaDe(p: Piezas): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([TEXTO_AUTORIZACION_VERSION, p])));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface ResumenAutorizacion {
  piezas: { itemId: string; servicio: string; opera: string; fecha: string; montoMxn: number; politica: string }[];
  totalMxn: number; huella: string;
  /** El viaje tiene otros servicios que no entran en este pago. */
  hayAparte: boolean;
  /** REQ-11724: precio de hoy por pieza, para que «Tu viaje por día» enseñe el mismo monto que se autoriza. */
  precios: Precios;
}

/** Condición 1: lo que el cliente ve antes de pulsar el botón. null = no hay nada que autorizar. */
// REQ-11701
export async function resumenAutorizacion(deps: AutorizarDeps, cookie: string | null, idioma: CartLang): Promise<ResumenAutorizacion | null> {
  const cart = deps.enabled ? await deps.carrito(cookie) : null;
  if (!cart || cart.lines.length === 0) return null;
  const { p, precios } = await piezasPorAutorizar(deps, cart, idioma);
  if (p.autorizacion.lineas.length === 0) return null;
  const ya = new Set(await deps.yaAutorizadas(cart.id));
  return {
    piezas: p.autorizacion.lineas.map((l) => ({ itemId: l.itemId, servicio: p.servicios[l.itemId], opera: l.opera, fecha: l.fecha, montoMxn: l.montoMxn, politica: l.politica })),
    totalMxn: p.autorizacion.totalMxn, huella: await huellaDe(p),
    hayAparte: cart.lines.filter((l) => !l.evento && !ya.has(idDeLinea(l))).length > p.autorizacion.lineas.length,
    precios,
  };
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
  if (!cart || cart.lines.length === 0) return no(409, "cambio");
  const { p } = await piezasPorAutorizar(deps, cart, b.data.idioma);
  if (p.autorizacion.lineas.length === 0) return no(409, "sin_piezas");
  if ((await huellaDe(p)) !== b.data.huella) return no(409, "cambio");

  const folio = deps.folio();
  const successUrl = await deps.urlReserva(folio);
  const customer = await deps.crearCliente(b.data.email);
  const sesion = await deps.crearSesion(paramsSesionAutorizacion({
    customer, folio, totalMxn: p.autorizacion.totalMxn, version: TEXTO_AUTORIZACION_VERSION, idioma: b.data.idioma,
    successUrl, cancelUrl: `${deps.baseUrl}/arma-tu-viaje`,
  }));
  await deps.guardar({ folio, cartId: cart.id, email: b.data.email, userId, stripeCustomerId: customer, setupSessionId: sesion.id, textoVersion: TEXTO_AUTORIZACION_VERSION, idioma: b.data.idioma, titular: { nombre: b.data.nombre, apellidos: b.data.apellidos }, ...p });
  return { status: 200, body: { ok: true, url: sesion.url, folio } };
}

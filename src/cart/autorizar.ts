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

/** Versión del texto legal que ve el cliente (condición 5). Cambia cuando cambie el texto. */
export const TEXTO_AUTORIZACION_VERSION = "2026-12-21";

export interface NuevaAutorizacion {
  folio: string; cartId: string; email: string; userId: string | null; stripeCustomerId: string; setupSessionId: string;
  textoVersion: string; idioma: string; autorizacion: AutorizacionViaje;
  /** Nombre del servicio por pieza, para la lista que ve el cliente y los correos. */
  servicios: Record<string, string>;
  /** Personas de cada pieza al autorizar: es lo que se le pide a su prestador (el carrito puede cambiar después). */
  personas: Record<string, { adults: number; children: number }>;
}

export interface AutorizarDeps {
  enabled: boolean;
  carrito(cookie: string | null): Promise<{ id: string; lines: ServerCartLine[] } | null>;
  /** Candado de publicación: el proveedor tiene alta para cobrar. */
  puedeCobrar(provider: string): boolean;
  /** Nombre del prestador como lo ve el cliente («opera …»). */
  nombreProveedor(provider: string): string;
  aMxn(amount: number, currency: string): number;
  /** Política de cancelación de la ficha de esa línea; null si no se puede leer (entonces no se autoriza la pieza). */
  politica(line: ServerCartLine): Promise<string | null>;
  crearCliente(email: string): Promise<string>;
  crearSesion(params: Record<string, string>): Promise<{ id: string; url: string }>;
  guardar(a: NuevaAutorizacion): Promise<void>;
  folio(): string;
  baseUrl: string;
}

const Body = z.object({ email: z.string().trim().email().max(200), idioma: z.enum(["es", "en", "pt", "fr", "it", "de"]).default("es") });

export const idDeLinea = (l: Pick<ServerCartLine, "ref" | "date">) => `${l.ref}|${l.date}`;

// REQ-11701
export async function autorizarViaje(
  deps: AutorizarDeps, cookie: string | null, raw: unknown, userId: string | null,
): Promise<{ status: number; body: unknown }> {
  if (!deps.enabled) return { status: 404, body: null };
  const b = Body.safeParse(raw);
  if (!b.success) return { status: 400, body: { ok: false, error: "Escribe un correo válido." } };
  const cart = await deps.carrito(cookie);
  if (!cart || cart.lines.length === 0) return { status: 404, body: { ok: false, error: "Tu viaje está vacío." } };

  const piezas: CartItem[] = [];
  const servicios: Record<string, string> = {};
  const personas: NuevaAutorizacion["personas"] = {};
  for (const l of cart.lines) {
    if (l.quote || l.amount == null || !l.currency || !deps.puedeCobrar(l.provider)) continue;
    const politica = await deps.politica(l);
    if (!politica) continue;
    servicios[idDeLinea(l)] = l.title;
    personas[idDeLinea(l)] = { adults: l.adults, children: l.children };
    piezas.push({ id: idDeLinea(l), providerId: l.provider, chargedBy: deps.nombreProveedor(l.provider), date: l.date, price: { amount: l.amount, currency: l.currency }, cancellationPolicy: { text: politica } } as unknown as CartItem);
  }
  const autorizacion = autorizacionViaje(piezas, (m) => deps.aMxn(m.amount, m.currency));
  if (autorizacion.lineas.length === 0) return { status: 409, body: { ok: false, error: "Ninguna pieza de tu viaje se puede pagar en línea; escríbenos por WhatsApp." } };

  const folio = deps.folio();
  const customer = await deps.crearCliente(b.data.email);
  const sesion = await deps.crearSesion(paramsSesionAutorizacion({
    customer, folio, totalMxn: autorizacion.totalMxn, version: TEXTO_AUTORIZACION_VERSION,
    successUrl: `${deps.baseUrl}/arma-tu-viaje?autorizado=${encodeURIComponent(folio)}`,
    cancelUrl: `${deps.baseUrl}/arma-tu-viaje`,
  }));
  await deps.guardar({ folio, cartId: cart.id, email: b.data.email, userId, stripeCustomerId: customer, setupSessionId: sesion.id, textoVersion: TEXTO_AUTORIZACION_VERSION, idioma: b.data.idioma, autorizacion, servicios, personas });
  return { status: 200, body: { ok: true, url: sesion.url, folio } };
}

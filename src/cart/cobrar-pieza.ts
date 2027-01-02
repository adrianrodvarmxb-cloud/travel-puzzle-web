/**
 * REQ-11701 (dictamen 21-12-2026, condiciones 2, 3 y 4): cobro de una pieza cuando su prestador la confirma.
 * Primero el correo de aviso; luego un solo intento de cobrar lo retenido (REQ-12537). Si la retención ya no está, enlace de pago de 24 h.
 */
import { puedeCobrarPieza, type LineaAutorizada } from "./lib/autorizacion-viaje";
import { pasoDelCargo } from "./lib/cargo-al-confirmar";
import { correoAntesDelCobro, correoCargoNoAutorizado, correoDePieza } from "./lib/correos-cargo";
import { VIGENCIA_ENLACE_S } from "./lib/enlace-pieza";

export interface PiezaParaCobro {
  folio: string; email: string; idioma: string; estado: string; customer: string; paymentMethod: string | null; ultimos4: string | null;
  /** Día en que autorizó, ISO. */
  autorizadaEl: string; lineas: LineaAutorizada[]; servicios: Record<string, string>;
  cargo: { estado: string; intentos: number; correoEnviado: boolean; montoMxn: number; paymentIntent?: string }; yaCobradas: string[];
}
export interface Confirmacion { folio: string; itemId: string; montoMxn: number; fecha: string; providerId: string; prestador: string }
export interface CobroDeps {
  leer(folio: string, itemId: string): Promise<PiezaParaCobro | null>;
  marcarCorreo(folio: string, itemId: string, at: Date): Promise<boolean>;
  /** Aparta el único intento antes de llamar a Stripe; false = otro proceso la tomó o el cliente la acaba de quitar. */
  apartar(folio: string, itemId: string, montoMxn: number, at: Date): Promise<boolean>;
  enviar(m: { to: string; subject: string; text: string }): Promise<unknown>;
  /** La llave de idempotencia es folio+pieza: repetir la llamada nunca cobra dos veces. Lanza si no se sabe si pasó. */
  cobrar(p: { customer: string; paymentMethod: string; montoMxn: number; folio: string; itemId: string; retencion?: string }): Promise<{ ok: boolean; paymentIntent?: string }>;
  /** REQ-11809: el correo con el enlace de pago ya salió. */
  marcarEnlace(folio: string, itemId: string, at: Date): Promise<unknown>;
  registrar(folio: string, itemId: string, r: { estado: "cobrado" | "rechazado"; paymentIntent?: string; at: Date }): Promise<unknown>;
  enlacePago(folio: string, itemId: string, montoMxn: number): Promise<string>;
  urlReserva(folio: string): Promise<string>;
  now: Date;
  log?(m: string): void;
}
export type ResultadoCobro = "cobrado" | "enlace_al_cliente" | "no_cobrar" | "esperar" | "listo" | "incierto";

// REQ-11701
export async function cobrarPieza(d: CobroDeps, c: Confirmacion): Promise<ResultadoCobro> {
  const p = await d.leer(c.folio, c.itemId);
  if (!p || p.estado !== "autorizada" || !p.paymentMethod || !p.ultimos4) return "no_cobrar";
  if (p.cargo.estado === "cobrando") return "incierto"; // el intento ya se hizo y no se sabe cómo acabó: lo cierra conciliarCargo
  if (p.cargo.intentos > 0) return p.cargo.estado === "cobrado" ? "listo" : "enlace_al_cliente"; // un solo intento
  if (p.cargo.estado !== "pendiente") return "no_cobrar"; // el prestador no confirmó o la pieza se quitó: ya no se cobra
  if (!puedeCobrarPieza({ lineas: p.lineas, totalMxn: 0 }, c, p.yaCobradas)) return "no_cobrar";
  const linea = p.lineas.find((l) => l.itemId === c.itemId)!;
  const servicio = p.servicios[c.itemId] ?? c.itemId;

  let correoEnviado = p.cargo.correoEnviado;
  if (!correoEnviado) {
    try {
      const m = correoAntesDelCobro({ prestador: c.prestador, servicio, fecha: c.fecha, montoMxn: c.montoMxn, ultimos4: p.ultimos4, autorizadaEl: p.autorizadaEl, folio: p.folio, politica: linea.politica, urlReserva: await d.urlReserva(p.folio) }, p.idioma);
      await d.enviar({ to: p.email, subject: m.asunto, text: m.texto });
      correoEnviado = await d.marcarCorreo(c.folio, c.itemId, d.now);
    } catch { correoEnviado = false; }
  }
  const paso = pasoDelCargo({ autorizada: true, confirmado: true, correoEnviado, intentos: 0 });
  if (paso.kind !== "cobrar") return paso.kind === "no_cobrar" ? "no_cobrar" : "esperar";
  if (!(await d.apartar(c.folio, c.itemId, c.montoMxn, d.now))) return "no_cobrar";
  return cargar(d, p, linea, c.montoMxn);
}

/**
 * REQ-11701: un cargo que quedó en «cobrando» porque Stripe no contestó. Se repite la misma llamada con la misma llave:
 * Stripe devuelve el resultado del primer intento (o hace el único, si nunca le llegó). Solo dentro de las 24 h de la llave.
 */
// REQ-11701
export async function conciliarCargo(d: CobroDeps, folio: string, itemId: string): Promise<ResultadoCobro> {
  const p = await d.leer(folio, itemId);
  const linea = p?.lineas.find((l) => l.itemId === itemId);
  if (!p || !linea || !p.paymentMethod || p.cargo.estado !== "cobrando") return "no_cobrar";
  return cargar(d, p, linea, p.cargo.montoMxn);
}

/** Comprobante de una pieza cobrada (al confirmar o al pagar el enlace). Ya se cobró: si el correo falla, no lo deshace. */
// REQ-11701
export async function enviarComprobante(d: Pick<CobroDeps, "enviar" | "urlReserva" | "log">, p: Pick<PiezaParaCobro, "folio" | "email" | "idioma" | "servicios">, linea: LineaAutorizada, montoMxn: number): Promise<void> {
  try {
    const m = correoDePieza("cobrado", { servicio: p.servicios[linea.itemId] ?? linea.itemId, prestador: linea.opera, fecha: linea.fecha, montoMxn, folio: p.folio, urlReserva: await d.urlReserva(p.folio) }, p.idioma);
    await d.enviar({ to: p.email, subject: m.asunto, text: m.texto });
  } catch (e) { d.log?.(`[carrito] comprobante ${p.folio} ${linea.itemId}: ${(e as Error).message}`); }
}

async function cargar(d: CobroDeps, p: PiezaParaCobro, linea: LineaAutorizada, montoMxn: number): Promise<ResultadoCobro> {
  const { itemId } = linea;
  let r: { ok: boolean; paymentIntent?: string };
  try { r = await d.cobrar({ customer: p.customer, paymentMethod: p.paymentMethod!, montoMxn, folio: p.folio, itemId, retencion: p.cargo.paymentIntent }); }
  catch (e) { d.log?.(`[carrito] cargo ${p.folio} ${itemId} sin respuesta: ${(e as Error).message}`); return "incierto"; } // nunca se manda el enlace: pudo haberse cobrado
  await d.registrar(p.folio, itemId, { estado: r.ok ? "cobrado" : "rechazado", paymentIntent: r.paymentIntent, at: d.now });
  if (r.ok) {
    await enviarComprobante(d, p, linea, montoMxn);
    return "cobrado";
  }
  try { await enviarEnlace(d, p, itemId, montoMxn); }
  catch (e) { d.log?.(`[carrito] enlace de pago ${p.folio} ${itemId} sin enviar: ${(e as Error).message}`); } // lo reintenta el barrido de cada hora
  return "enlace_al_cliente";
}

/** REQ-11809: el correo con el enlace de 24 h de un cargo rechazado. Lanza si no sale; solo se marca cuando salió. */
// REQ-11809
export async function enviarEnlace(d: CobroDeps, p: Pick<PiezaParaCobro, "folio" | "email" | "idioma" | "servicios">, itemId: string, montoMxn: number): Promise<void> {
  const m = correoCargoNoAutorizado({ servicio: p.servicios[itemId] ?? itemId, montoMxn, limite: new Date(d.now.getTime() + VIGENCIA_ENLACE_S * 1000), urlPago: await d.enlacePago(p.folio, itemId, montoMxn) }, p.idioma);
  await d.enviar({ to: p.email, subject: m.asunto, text: m.texto });
  await d.marcarEnlace(p.folio, itemId, d.now);
}

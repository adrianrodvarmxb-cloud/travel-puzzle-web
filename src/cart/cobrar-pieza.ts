/**
 * REQ-11701 (dictamen 21-12-2026, condiciones 2, 3 y 4): cobro de una pieza cuando su prestador la confirma.
 * Primero el correo de aviso; luego un solo intento off_session. Si el banco rechaza, enlace de pago de 24 h.
 */
import { puedeCobrarPieza, type LineaAutorizada } from "./lib/autorizacion-viaje";
import { pasoDelCargo } from "./lib/cargo-al-confirmar";
import { correoAntesDelCobro, correoCargoNoAutorizado } from "./lib/correos-cargo";

export interface PiezaParaCobro {
  folio: string; email: string; estado: string; customer: string; paymentMethod: string | null; ultimos4: string | null;
  autorizadaEl: string; lineas: LineaAutorizada[]; servicios: Record<string, string>;
  cargo: { estado: string; intentos: number; correoEnviado: boolean }; yaCobradas: string[];
}
export interface Confirmacion { folio: string; itemId: string; montoMxn: number; fecha: string; providerId: string; prestador: string }
export interface CobroDeps {
  leer(folio: string, itemId: string): Promise<PiezaParaCobro | null>;
  marcarCorreo(folio: string, itemId: string, at: Date): Promise<boolean>;
  enviar(m: { to: string; subject: string; text: string }): Promise<unknown>;
  /** Un solo intento; la llave de idempotencia es folio+pieza, así un reintento del proceso nunca cobra dos veces. */
  cobrar(p: { customer: string; paymentMethod: string; montoMxn: number; folio: string; itemId: string }): Promise<{ ok: boolean; paymentIntent?: string }>;
  registrar(folio: string, itemId: string, r: { estado: "cobrado" | "rechazado"; paymentIntent?: string; at: Date }): Promise<unknown>;
  enlacePago(folio: string, itemId: string, montoMxn: number): Promise<string>;
  urlReserva: string;
  now: Date;
}
export type ResultadoCobro = "cobrado" | "enlace_al_cliente" | "no_cobrar" | "esperar" | "listo";

const fechaCorta = (d: Date) => d.toISOString().slice(0, 10).split("-").reverse().join("-");

// REQ-11701
export async function cobrarPieza(d: CobroDeps, c: Confirmacion): Promise<ResultadoCobro> {
  const p = await d.leer(c.folio, c.itemId);
  if (!p || p.estado !== "autorizada" || !p.paymentMethod || !p.ultimos4) return "no_cobrar";
  if (p.cargo.intentos > 0) return p.cargo.estado === "cobrado" ? "listo" : "enlace_al_cliente"; // un solo intento
  if (p.cargo.estado !== "pendiente") return "no_cobrar"; // el prestador no confirmó o la pieza se quitó: ya no se cobra
  if (!puedeCobrarPieza({ lineas: p.lineas, totalMxn: 0 }, c, p.yaCobradas)) return "no_cobrar";
  const linea = p.lineas.find((l) => l.itemId === c.itemId)!;
  const servicio = p.servicios[c.itemId] ?? c.itemId;

  let correoEnviado = p.cargo.correoEnviado;
  if (!correoEnviado) {
    const m = correoAntesDelCobro({ prestador: c.prestador, servicio, fecha: c.fecha, montoMxn: c.montoMxn, ultimos4: p.ultimos4, autorizadaEl: p.autorizadaEl, folio: p.folio, politica: linea.politica, urlReserva: d.urlReserva });
    try { await d.enviar({ to: p.email, subject: m.asunto, text: m.texto }); correoEnviado = await d.marcarCorreo(c.folio, c.itemId, d.now); } catch { correoEnviado = false; }
  }
  const paso = pasoDelCargo({ autorizada: true, confirmado: true, correoEnviado, intentos: 0 });
  if (paso.kind !== "cobrar") return paso.kind === "no_cobrar" ? "no_cobrar" : "esperar";

  const r = await d.cobrar({ customer: p.customer, paymentMethod: p.paymentMethod, montoMxn: c.montoMxn, folio: c.folio, itemId: c.itemId }).catch(() => ({ ok: false as const }));
  await d.registrar(c.folio, c.itemId, { estado: r.ok ? "cobrado" : "rechazado", paymentIntent: "paymentIntent" in r ? r.paymentIntent : undefined, at: d.now });
  if (r.ok) return "cobrado";
  const limite = new Date(d.now.getTime() + 24 * 3600_000);
  const m = correoCargoNoAutorizado({ servicio, montoMxn: c.montoMxn, limite: fechaCorta(limite), urlPago: await d.enlacePago(c.folio, c.itemId, c.montoMxn) });
  await d.enviar({ to: p.email, subject: m.asunto, text: m.texto });
  return "enlace_al_cliente";
}

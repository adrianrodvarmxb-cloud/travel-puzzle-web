/**
 * REQ-11701 (dictamen 21-12-2026, punto 3 y condiciones 2 a 4): la pieza autorizada del carrito ante su prestador.
 * - Se le pide por el flujo de siempre (`solicitarReserva`: mismo candado, mismo gate B y misma bandeja de borradores);
 *   aquí solo se le da el viaje desde lo autorizado en vez de un TripRequest. Nada nuevo sale directo a proveedores.
 * - Al resolverse la solicitud no hay retención que capturar: si confirmó, `cobrarPieza` (detrás del cobro automático
 *   del proveedor, gate C); si no hay lugar o venció, el cargo queda «no_confirmada» y no se cobra nada.
 * Orquesta; todo llega por parámetro.
 */
import type { Evento, ResultadoDinero } from "@/reservas-proveedor/lib/dinero";
import type { ViajeSolicitado } from "@/reservas-proveedor/lib/viaje";
import type { CargoRepo } from "./cargo-repo";
import { cobrarPieza, type CobroDeps } from "./cobrar-pieza";
import { correoDePieza } from "./lib/correos-cargo";
import { leerRefPieza, refDePieza, viajeDePieza } from "./lib/ref-pieza";

type Leer = Pick<CargoRepo, "leer">;

// REQ-11701: solo una pieza de un viaje autorizado, con su cargo pendiente y sin intento, se pide o se cobra.
async function piezaViva(ref: string, repo: Leer) {
  const r = leerRefPieza(ref);
  const a = r ? await repo.leer(r.folio) : null;
  const p = a ? viajeDePieza(ref, a) : null;
  const cargo = p ? a!.cargos[p.linea.itemId] : undefined;
  return a && p && cargo ? { a, ...p, cargo, viva: a.estado === "autorizada" && cargo.estado === "pendiente" && cargo.intentos === 0 } : null;
}

// REQ-11701: lo que `solicitarReserva` lee en lugar del TripRequest (`repo.viajeYProveedor`).
export async function viajeYProveedorDePieza(
  ref: string, d: { repo: Leer; proveedor(id: string): Promise<Record<string, unknown> | null> },
): Promise<{ viaje: ViajeSolicitado; proveedor: Record<string, unknown> | null; agencia: null } | null> {
  const p = await piezaViva(ref, d.repo);
  if (!p?.viva) return null;
  return { viaje: p.viaje, proveedor: await d.proveedor(p.linea.providerId), agencia: null };
}

export interface DepsSolicitarPiezas {
  /** CART_CHECKOUT_ON. */
  enabled: boolean;
  repo: Leer;
  /** `solicitarReserva` con sus dependencias reales (candado, gate B, bandeja). */
  solicitar(ref: string): Promise<string>;
  log?: (m: string) => void;
}

// REQ-11701: tras autorizar el viaje, cada pieza pasa por el flujo de reservas-proveedor; una que falla no frena a las demás.
export async function solicitarPiezas(folio: string, d: DepsSolicitarPiezas): Promise<{ ref: string; resultado: string }[]> {
  const a = d.enabled ? await d.repo.leer(folio) : null;
  if (!a || a.estado !== "autorizada") return [];
  const out: { ref: string; resultado: string }[] = [];
  for (let i = 0; i < a.lineas.length; i++) {
    if (a.cargos[a.lineas[i].itemId]?.estado === "quitada") continue; // ya estaba autorizada en otra sesión
    const ref = refDePieza(a.folio, i + 1);
    const resultado = await d.solicitar(ref).catch((e) => { d.log?.(`[carrito] solicitud ${ref}: ${(e as Error).message}`); return "error"; });
    out.push({ ref, resultado });
  }
  return out;
}

// REQ-11701: para el enlace del prestador ('closed' = ya no confirma nada). null = no es una pieza del carrito.
export async function estadoDePieza(ref: string, repo: Leer): Promise<"closed" | "held" | null> {
  if (!leerRefPieza(ref)) return null;
  return (await piezaViva(ref, repo))?.viva ? "held" : "closed";
}

export interface DepsResolverPieza { enabled: boolean; repo: Pick<CargoRepo, "leer" | "noConfirmada">; cobro: CobroDeps; now: Date }

const pieza = (texto: string): ResultadoDinero => ({ tipo: "pieza", texto });

// REQ-11701: lo que `resolverDinero` hace con una pieza del carrito. null = no es una pieza (sigue el flujo de la retención).
export async function resolverPieza(s: { ref: string; proveedorId: string }, e: Evento, cobroAuto: boolean, d: DepsResolverPieza): Promise<ResultadoDinero | null> {
  const r = leerRefPieza(s.ref);
  if (!r) return null;
  const p = await piezaViva(s.ref, d.repo);
  const de = `Pieza del carrito (viaje ${r.folio}, monto retenido)`;
  if (!p) return pieza(`${de}: no se encontró su autorización. No se cobró nada.`);
  const { linea } = p;
  if (e.estado !== "confirmada") {
    if (e.origen === "correo") return pieza(`${de}: un correo no cierra la pieza; sigue pendiente y no se cobró nada.`);
    const marcada = await d.repo.noConfirmada(r.folio, linea.itemId, d.now);
    if (marcada) {
      const m = correoDePieza("no_confirmada", { servicio: p.a.servicios[linea.itemId] ?? linea.itemId, prestador: linea.opera, fecha: linea.fecha, montoMxn: linea.montoMxn, folio: r.folio, urlReserva: await d.cobro.urlReserva(r.folio) }, p.a.idioma);
      await d.cobro.enviar({ to: p.a.email, subject: m.asunto, text: m.texto }).catch((x) => d.cobro.log?.(`[carrito] aviso no confirmada ${s.ref}: ${(x as Error).message}`));
    }
    return pieza(`${de}: el prestador no confirmó; ${marcada ? "la pieza quedó sin cobro" : "la pieza ya no estaba pendiente"}. No se cobró nada y las demás piezas del viaje siguen.`);
  }
  if (!d.enabled) return pieza(`${de}: el cobro del carrito (CART_CHECKOUT_ON) está apagado. No se cobró nada.`);
  if (!cobroAuto) return pieza(`${de}: el cobro automático está apagado para este proveedor. No se cobró nada y la pieza sigue autorizada.`);
  // El prestador y la fecha son los de la solicitud resuelta; `puedeCobrarPieza` los compara con lo autorizado (condición 2).
  const res = await cobrarPieza(d.cobro, { folio: r.folio, itemId: linea.itemId, montoMxn: linea.montoMxn, fecha: linea.fecha, providerId: s.proveedorId, prestador: linea.opera });
  const centavos = Math.round(linea.montoMxn * 100);
  if (res === "cobrado") return { tipo: "cobrado", centavos };
  if (res === "incierto") return pieza(`${de}: Stripe no contestó y no se sabe si pasó el cargo. NO lo cobres a mano: se vuelve a consultar solo cada hora y te aviso el resultado.`);
  if (res === "listo") return { tipo: "cobrado", centavos, duplicado: true };
  if (res === "enlace_al_cliente") return pieza(`${de}: el banco del cliente no autorizó el cargo (un solo intento, no se reintenta). Al cliente se le manda un enlace para pagar esa pieza en 24 h; su lugar queda firme solo si paga.`);
  return pieza(`${de}: No se cobró: la pieza ya no está autorizada o pendiente, o no salió el correo de aviso al cliente.`);
}

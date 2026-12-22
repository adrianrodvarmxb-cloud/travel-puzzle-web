/**
 * REQ-11701 (R3-3, plan firmado 20-12-2026: `docs/plan-cobro-carrito-2026-12-20.md`; cita REQ-107 y D15): cobro del
 * carrito. Lo que cobra Travel Puzzle se paga con la tarjeta del cliente (una vez; luego un toque por pieza, cada una con
 * su propia retención); lo que cobra el proveedor sigue con su enlace y lo de afiliado con el suyo. Puro: el candado de
 * cobro (`publicacion.ts`) y quién cobra con su propio checkout llegan por parámetro.
 */
import type { Cart } from "./cart";
import type { CartItem, Money } from "./item";

export interface CobroDeps {
  /** Candado de publicación: el proveedor tiene alta para cobrar (`tourPermite(id, "cobrar")`). */
  puedeCobrar(providerId: string): boolean;
  /** El proveedor cobra con su propio checkout (p. ej. el `paymentUrl` de FREETOUR). */
  cobraElProveedor(providerId: string): boolean;
}

export type MotivoBloqueo = "sin_alta_para_cobrar" | "seguro_solo_enlace";

export interface PlanCobro {
  /** Se pagan con la tarjeta del cliente en Stripe (un toque si la guardó). */
  travelPuzzle: CartItem[];
  /** Cada una con el enlace de pago de su proveedor. */
  proveedor: CartItem[];
  /** Enlace de afiliado: se paga en el sitio del proveedor. */
  afiliado: CartItem[];
  /** No se cobran; el carrito dice por qué y ofrece pedirlas por WhatsApp. */
  bloqueadas: { itemId: string; motivo: MotivoBloqueo }[];
}

/** Lo que cuesta 0, lo ya confirmado y lo cancelado no se cobra (mismo criterio que `splitByProvider`). */
const pagable = (i: CartItem) => i.price.amount > 0 && i.status !== "cancelled" && i.status !== "confirmed";

// REQ-11701
export function planCobro(cart: Cart, d: CobroDeps): PlanCobro {
  const plan: PlanCobro = { travelPuzzle: [], proveedor: [], afiliado: [], bloqueadas: [] };
  for (const item of cart.items.filter(pagable)) {
    if (item.mode === "deeplink") plan.afiliado.push(item);
    else if (item.type === "insurance") plan.bloqueadas.push({ itemId: item.id, motivo: "seguro_solo_enlace" }); // REQ-107
    else if (d.cobraElProveedor(item.providerId)) plan.proveedor.push(item);
    else if (d.puedeCobrar(item.providerId)) plan.travelPuzzle.push(item);
    else plan.bloqueadas.push({ itemId: item.id, motivo: "sin_alta_para_cobrar" });
  }
  return plan;
}

export interface AvisoCobro { monto: Money; opera: string; cancelacion: string }

/** D15: «con aviso antes de cobrar (como Viator)»: monto, quién opera y política de esa pieza. */
// REQ-11701
export function avisoAntesDeCobrar(item: CartItem): AvisoCobro {
  return { monto: item.price, opera: item.chargedBy, cancelacion: item.cancellationPolicy.text };
}

export interface TarjetaGuardada { marca: string; ultimos4: string }
export type BotonPago = { kind: "un_toque"; marca: string; ultimos4: string } | { kind: "pago"; ofreceGuardar: true };

/** Con tarjeta guardada (y bien formada), un toque; si no, el pago normal con la casilla para guardarla. */
// REQ-11701
export function botonPago(tarjeta: TarjetaGuardada | null): BotonPago {
  return tarjeta && /^\d{4}$/.test(tarjeta.ultimos4) ? { kind: "un_toque", marca: tarjeta.marca, ultimos4: tarjeta.ultimos4 } : { kind: "pago", ofreceGuardar: true };
}

/** D15: la tarjeta se guarda solo con permiso explícito (la casilla sin marcar por omisión). */
// REQ-11701
export function cargoGuardaTarjeta(o: { guardarMarcado?: boolean }): boolean {
  return o.guardarMarcado === true;
}

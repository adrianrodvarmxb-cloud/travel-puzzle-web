/** REQ-11701 (PR 2 de 4): I/O del cobro por pieza. Stripe y la cuenta llegan por parámetro; nada cobra con CART_CHECKOUT_ON apagada. */
import { botonPago, type BotonPago } from "./lib/cobro";
import { sesionPieza, tarjetaMasNueva, type SesionPiezaInput } from "./lib/stripe-pieza";

type ClienteDe = (cuentaId: string) => Promise<string | null>;

export type AbrirPago = { ok: true; sesion: string; url: string } | { ok: false; motivo: "apagado" | "invalido" };

// REQ-11701
export async function abrirPagoPieza(
  input: Omit<SesionPiezaInput, "clienteStripe"> & { cuentaId: string },
  deps: { checkoutOn: boolean; stripe: { createCheckoutSession(p: Record<string, string>): Promise<{ id: string; url: string }> }; clienteDe: ClienteDe },
): Promise<AbrirPago> {
  if (!deps.checkoutOn) return { ok: false, motivo: "apagado" };
  const clienteStripe = await deps.clienteDe(input.cuentaId);
  let params: Record<string, string>;
  try { params = sesionPieza({ ...input, clienteStripe }); } catch { return { ok: false, motivo: "invalido" }; }
  const s = await deps.stripe.createCheckoutSession(params);
  return { ok: true, sesion: s.id, url: s.url };
}

// REQ-11701: si Stripe no responde, el botón cae al pago normal; nunca bloquea el carrito.
export async function botonDeCuenta(
  cuentaId: string,
  deps: { clienteDe: ClienteDe; stripe: { listCustomerCards(id: string): Promise<unknown> } },
): Promise<BotonPago> {
  const cliente = await deps.clienteDe(cuentaId).catch(() => null);
  if (!cliente) return botonPago(null);
  return botonPago(await deps.stripe.listCustomerCards(cliente).then(tarjetaMasNueva, () => null));
}

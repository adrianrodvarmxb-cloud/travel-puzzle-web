/** REQ-11701 (PR 2 de 4): I/O del cobro por pieza. Stripe y la cuenta llegan por parámetro. La sesión de cada pieza es la retención de siempre (`buildCheckoutParams` con `guardarTarjeta`). */
import { botonPago, type BotonPago } from "./lib/cobro";
import { tarjetaMasNueva } from "./lib/tarjeta-guardada";

type ClienteDe = (cuentaId: string) => Promise<string | null>;

// REQ-11701: si Stripe no responde, el botón cae al pago normal; nunca bloquea el carrito.
export async function botonDeCuenta(
  cuentaId: string,
  deps: { clienteDe: ClienteDe; stripe: { listCustomerCards(id: string): Promise<unknown> } },
): Promise<BotonPago> {
  const cliente = await deps.clienteDe(cuentaId).catch(() => null);
  if (!cliente) return botonPago(null);
  return botonPago(await deps.stripe.listCustomerCards(cliente).then(tarjetaMasNueva, () => null));
}

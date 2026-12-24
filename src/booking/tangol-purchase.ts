/**
 * REQ-10964 · Ola 8, paso de reserva único, PR 4: orquestador del cobro con retención de un tour de Tangol (frente
 * #535; plan `docs/plan-reservas-tangol-2026-11.md` §2 pasos 6 y 7; G1 = B, G2 = B, G8 = B, G10 = A, G11 = A firmadas
 * el 14-11-2026 en #553; REQ-10766: compra de prueba antes del encendido; ruta crítica 3 de REQ-10955).
 *
 * Qué hace, en orden: busca el tour por su slug; pide las tarifas públicas en vivo (G10 = A, la misma caché corta que
 * la página); re-cotiza con las mismas reglas que el paso de personas (`tangolPeopleQuote`); comprueba las edades de
 * los niños contra la ficha y el hotel si la opción recoge (`checkTravellers`); compara con el total que vio el
 * cliente; y solo con `STRIPE_HOLD_ENABLED` y `STRIPE_ENABLED` encendidas da de alta `TripRequest` (`kind` «reserva»,
 * G11 = A) y abre el checkout de Stripe con captura manual (REQ-3482, `createPaymentLink` con `hold`), que crea la
 * fila de `Payment`. Con la retención apagada no guarda nada y contesta «disabled»: el cliente cae al asesor.
 * `MakeBooking` por la pasarela (tras el aviso «held» del webhook) es el PR 4a. Todas las dependencias entran por
 * parámetro (DIP, como `src/octo/purchase.ts`); `tangol-purchase-deps.ts` arma las reales.
 */
import { esPrecioPorGrupo } from "@/tangol/lib/por-grupo";
import { guardarConFolioUnico } from "@/trips/lib/request";
import type { TangolRates } from "@/tangol/lib/schemas";
import { transferFromDescription } from "@/tangol/lib/option-transfer";
import { holdApplies, safeCheckoutUrl } from "@/payments/lib/hold";
import type { LinkResult } from "@/payments/service";
import type { PayCurrency, PaymentKind } from "@/payments/lib/checkout";
import { checkTravellers, type TangolDetailsInput } from "./lib/tangol-details";
import { tangolDateOptions, tangolPeopleQuote } from "./lib/tangol-steps";
import { payCurrency, priceChanged, tangolRequestRow, type PurchaseCode, type TangolTourInfo } from "./lib/tangol-purchase";
import { menoresPermitidos } from "@/ficha/lib/edad-permitida"; // REQ-11775
import { permite } from "@/proveedores/lib/publicacion";

export interface TangolPurchaseDeps {
  now: Date;
  holdFlag: string | undefined;
  stripeFlag: string | undefined;
  /** El tour de Tangol por su slug (null si no existe o no es de Tangol). */
  findTour(slug: string): Promise<TangolTourInfo | null>;
  /** Tarifas públicas en vivo; null si no hay forma de pedirlas. */
  loadRates(externalId: number): Promise<TangolRates | null>;
  newId(): string;
  newRef(): string;
  saveRequest(row: Record<string, unknown>): Promise<void>;
  setRequestStatus(id: string, status: string): Promise<unknown>;
  createHold(input: { requestId: string; amount: number; currency: PayCurrency; kind: PaymentKind; hold: true }): Promise<LinkResult>;
  log(where: string, err: unknown): void;
  /** REQ-11438: candado de publicación (por omisión, el registro real de altas: Tangol con la excepción del PO del 13-12-2026). */
  permiteCobrar?: () => boolean;
}

export type TangolPurchaseResult = { ok: true; url: string; ref: string } | { ok: false; code: PurchaseCode };

const falla = (code: PurchaseCode): TangolPurchaseResult => ({ ok: false, code });

// REQ-10964
export async function startTangolPurchase(input: TangolDetailsInput, seen: number | null, d: TangolPurchaseDeps): Promise<TangolPurchaseResult> {
  let tour: TangolTourInfo | null;
  let rates: TangolRates | null;
  try {
    tour = await d.findTour(input.slug);
    if (!tour) return falla("not-found");
    if (esPrecioPorGrupo(tour.externalId)) return falla("disabled"); // REQ-12333: el total multiplicaría el precio del grupo
    rates = await d.loadRates(tour.externalId);
  } catch (e) {
    d.log(`[reserva tangol] ${input.slug}`, e);
    return falla("unavailable");
  }
  if (!rates) return falla("unavailable");

  const option = tangolDateOptions(rates, input.date, { now: d.now }).find((o) => o.code === input.option) ?? null;
  if (!option) return falla("not-offered");
  const quote = tangolPeopleQuote(rates, { date: input.date, option: input.option, ...input.people, menores: menoresPermitidos(tour.ages, tour.allowedAge) /* REQ-11775 */ });
  if (!quote.ok || quote.total === null) return falla("not-offered");

  const check = checkTravellers(input, { ages: tour.ages, allowedAge: tour.allowedAge /* REQ-11775 */, pickup: transferFromDescription(option.name) === true });
  if (!check.ok) return falla(check.code);
  if (priceChanged(seen, quote.total)) return falla("price-changed");
  const currency = payCurrency(quote.currency);
  if (!currency) {
    // REQ-11323: la moneda ya viene normalizada («1» → USD); si aun así no es MXN/USD/EUR (ARS, BRL, desconocida), se dice por qué.
    d.log(`[reserva tangol] moneda no cobrable ${input.slug}`, `moneda «${quote.currency ?? "sin moneda"}» de la tarifa de la opción ${input.option}`);
    return falla("unavailable");
  }

  if (!holdApplies({ holdFlag: d.holdFlag, stripeFlag: d.stripeFlag, kind: "reserva", estimate: quote.total })) return falla("disabled");
  // REQ-11438 (decisión 48, REQ-10625): sin permiso de «cobrar» no se abre el cobro aunque las banderas estén encendidas.
  if (!(d.permiteCobrar ?? (() => permite("tangol", "cobrar")))()) return falla("disabled");

  const id = d.newId();
  const total = quote.total;
  let ref: string;
  try {
    // REQ-11654: un folio repetido se cambia por otro en vez de dejar al cliente sin compra.
    ref = await guardarConFolioUnico(d.newRef, (r) => d.saveRequest(tangolRequestRow({ input, tour, option: { code: option.code, name: option.name, startTime: option.startTime }, quote: { total, currency }, id, ref: r, at: d.now })));
  } catch (e) {
    d.log(`[reserva tangol] alta ${input.slug}`, e);
    return falla("unavailable");
  }
  try {
    const r = await d.createHold({ requestId: id, amount: quote.total, currency, kind: "total", hold: true });
    const url = r.ok ? safeCheckoutUrl(r.url) : null;
    if (!url) {
      await d.setRequestStatus(id, "failed");
      return falla("stripe-error");
    }
    return { ok: true, url, ref };
  } catch (e) {
    d.log(`[reserva tangol] retención ${ref}`, e);
    await d.setRequestStatus(id, "failed").catch((x) => d.log(`[reserva tangol] estado ${ref}`, x));
    return falla("stripe-error");
  }
}

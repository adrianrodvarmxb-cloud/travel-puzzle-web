/**
 * REQ-11081 · Prueba automática de cobro con Stripe en MODO DE PRUEBAS (firma 2 del PO, 5-12-2026, REQ-10986).
 * Lógica pura: sin Stripe, sin base, sin fetch. La orquestación vive en `src/payments/prueba-cobro.ts`.
 *
 * Reglas que no se rompen:
 * - El servidor nunca paga: solo crea la solicitud «Prueba TP» y su enlace; el pago lo hace el navegador de la
 *   prueba, y SOLO si la sesión es `cs_test_` (en vivo se detiene sin pagar y lo reporta).
 * - Solo se reembolsa lo que esta misma prueba creó: solicitud marcada, sesión de prueba, pago pagado.
 */
import type { RequestInput } from "@/trips/schemas/request";

export type ModoStripe = "test" | "live" | "desconocido";

/** Datos fijos de la solicitud de prueba. El nombre y la marca identifican la solicitud como de la prueba. */
export const PRUEBA_TP = {
  firstName: "Prueba TP",
  lastName: "Automática",
  marca: "[PRUEBA_COBRO automática REQ-11081: no atender, se reembolsa sola]",
  phone: "+52 55 0000 0000",
} as const;

/** Modo de una sesión de Checkout por su id o por su URL (`cs_test_…` o `cs_live_…`). */
export function modoDeSesion(idOrUrl: string | null | undefined): ModoStripe {
  const s = idOrUrl ?? "";
  if (/(^|\/)cs_test_[A-Za-z0-9]/.test(s)) return "test";
  if (/(^|\/)cs_live_[A-Za-z0-9]/.test(s)) return "live";
  return "desconocido";
}

const fecha = (d: Date) => d.toISOString().slice(0, 10);
const masDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** Solicitud «Prueba TP»: personalizada (sin calendario que validar), fechas futuras, correo del equipo, 2 adultos. */
export function solicitudDePrueba(i: { tripId: string; email: string; now: Date }): RequestInput {
  return {
    kind: "personalizado",
    tripId: i.tripId,
    startDate: fecha(masDias(i.now, 45)),
    endDate: fecha(masDias(i.now, 47)),
    serviceType: "group",
    firstName: PRUEBA_TP.firstName,
    lastName: PRUEBA_TP.lastName,
    email: i.email,
    phone: PRUEBA_TP.phone,
    adults: 2,
    children: 0,
    infants: 0,
    childAges: [],
    hotel: "",
    comments: `${PRUEBA_TP.marca} Creada ${i.now.toISOString()}.`,
    consent: true,
    language: "es",
    website: "",
  };
}

export interface SolicitudMarcada { firstName: string; lastName: string; comments: string }

/** Solo cuenta como de prueba la que lleva el nombre, el apellido y la marca; una solicitud de cliente nunca. */
export function esSolicitudDePrueba(r: SolicitudMarcada): boolean {
  return r.firstName === PRUEBA_TP.firstName && r.lastName === PRUEBA_TP.lastName && r.comments.includes(PRUEBA_TP.marca);
}

export interface PagoReembolsable { status: string; stripeSessionId: string; paymentIntent: string | null }
export type MotivoNoReembolso = "live" | "not_paid" | "no_intent" | "not_test_request";

/** Condiciones para reembolsar: pago pagado, sesión de prueba, con intento de pago y solicitud de prueba. */
// REQ-11120: en vivo solo con PRUEBA_COBRO_VIVO_ON y solo la solicitud «Prueba TP» de hasta $10 MXN (1,000 centavos).
export const PRUEBA_COBRO_VIVO_MAX_CENTAVOS = 1000;
export function puedeReembolsar(p: PagoReembolsable, r: SolicitudMarcada, opts: { vivo?: boolean; centavos?: number } = {}): { ok: true } | { ok: false; code: MotivoNoReembolso } {
  if (!esSolicitudDePrueba(r)) return { ok: false, code: "not_test_request" };
  const modo = modoDeSesion(p.stripeSessionId);
  const vivoPermitido = modo === "live" && opts.vivo === true && typeof opts.centavos === "number" && opts.centavos > 0 && opts.centavos <= PRUEBA_COBRO_VIVO_MAX_CENTAVOS;
  if (modo !== "test" && !vivoPermitido) return { ok: false, code: "live" };
  if (p.status !== "paid") return { ok: false, code: "not_paid" };
  if (!p.paymentIntent || !p.paymentIntent.startsWith("pi_")) return { ok: false, code: "no_intent" };
  return { ok: true };
}

/** REQ-11120: permiso para reembolsar la prueba pagada en vivo por el PO. */
export function reembolsoVivoPermitido(env: Record<string, string | undefined>): boolean {
  return env.PRUEBA_COBRO_VIVO_ON === "true";
}

/** La ruta interna existe solo con la bandera en "true" y una llave cargada (mínimo 24 caracteres, como la del agente). */
export function pruebaCobroHabilitada(env: Record<string, string | undefined>): boolean {
  return env.PRUEBA_COBRO_ON === "true" && typeof env.PRUEBA_COBRO_TOKEN === "string" && env.PRUEBA_COBRO_TOKEN.length >= 24;
}

/**
 * REQ-11110: ¿el Checkout ya muestra el monto de la prueba en pesos ($10.00 MXN)?
 * Con Adaptive Pricing, Stripe enseña primero la divisa del visitante (el runner de GitHub está en EE. UU.: «0,53 US$»).
 * Acepta «$10.00», «MX$10.00», «10,00 MXN» y «MXN 10.00»; rechaza «US$10.00» y cualquier otra divisa.
 */
export function muestraDiezPesos(texto: string): boolean {
  const t = texto.replace(/ /g, " ");
  const re = /(US|CA|AU|NZ|HK|SG|R)?\$\s?10[.,]00(?!\d)|10[.,]00\s?MXN|MXN\s?10[.,]00/g;
  for (const m of t.matchAll(re)) {
    if (m[1] && m[1] !== "MX") continue;
    const antes = t.slice(Math.max(0, (m.index ?? 0) - 2), m.index ?? 0);
    if (m[0].startsWith("$") && /[A-Z]$/.test(antes) && !antes.endsWith("MX")) continue;
    return true;
  }
  return false;
}

/** REQ-11110: Stripe pide elegir divisa (Adaptive Pricing) en lugar de mostrar solo pesos. */
export function hayElegirDivisa(texto: string): boolean {
  return /elige (la |una )?divisa|choose (a |your )?currency/i.test(texto);
}

/** Lo que sale al navegador de la compra directa de Big Bus: sin net ni datos internos. Puro. */
import type { CatalogPlan, CityPlan, PlanOption } from "./catalog";
import type { OctoCalendarDay } from "./schemas";
import { guestPrice } from "./pricing";
import type { StartResult } from "../purchase";

export interface PublicDay {
  date: string;
  available: boolean;
  from: { amount: number; currency: string } | null;
}

/** Ciudad del plan para la ficha (el plan ya no trae net; se copia solo lo que usa la caja de compra). */
// REQ-3423
export function publicCity(plan: CatalogPlan | null, ref: string): CityPlan | null {
  return plan?.cities.find((c) => c.ref === ref) ?? null;
}

/** Calendario para la ficha: fecha, si se vende y precio «desde» al retail. Nunca el net. */
// REQ-3423
export function publicCalendar(days: OctoCalendarDay[]): PublicDay[] {
  return days.map((d) => ({
    date: d.localDate,
    available: d.available && d.status !== "SOLD_OUT" && d.status !== "CLOSED",
    from: d.pricingFrom?.retail ? guestPrice(d.pricingFrom) : null, // retail 0: sin precio por día
  }));
}

/** Mensaje para el cliente por cada motivo de rechazo. */
// REQ-3423
export function purchaseErrorMessage(code: Extract<StartResult, { ok: false }>["code"]): { status: number; message: string } {
  switch (code) {
    case "disabled":
      return { status: 404, message: "La compra en línea no está disponible." };
    case "not_found":
      return { status: 400, message: "Esta opción ya no está disponible. Recarga la página." };
    case "bad_units":
      return { status: 400, message: "Revisa el número de personas (de 1 a 20)." };
    case "past_date":
      return { status: 400, message: "Elige una fecha a partir de hoy." };
    case "sold_out":
      return { status: 409, message: "Ya no hay lugares para esa fecha. Elige otra." };
    case "unsupported_currency":
    case "no_price":
    case "no_fx":
    case "invalid_amount":
      return { status: 409, message: "No pudimos calcular el precio en pesos. Escríbenos y te ayudamos a reservar." };
    case "guardian": // REQ-11410
      return { status: 400, message: "Como viaja un menor, marca la confirmación del padre, madre o tutor." };
    case "reserve_failed":
    case "stripe_error":
      return { status: 502, message: "No pudimos abrir el pago. Intenta de nuevo en unos minutos." };
  }
}

/**
 * Ref de ciudad de Big Bus del viaje: por su código en D1 ("BBT-FR-M01-013" → "PAR", mapa `_codigos` de
 * bigbus-ciudades.json) o por el id del importador ("bbt-nyc" → "NYC"). Null si no es de Big Bus.
 */
// REQ-3423: en producción los ids son cuid («cmw1…»), así que solo con el id ninguna ficha tenía compra directa.
export function bigBusRefForTrip(tripId: string, refs: string[], code?: string | null, codigos: Record<string, string> = {}): string | null {
  const m = /^bbt-([a-z]{3})$/.exec(tripId);
  const ref = (code ? codigos[code] : undefined) ?? (m ? m[1].toUpperCase() : null);
  return ref && refs.includes(ref) ? ref : null;
}

export interface BuyState {
  ref: string;
  productId: string;
  optionId: string;
  date: string;
  qty: Record<string, number>;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  consent: boolean;
  language: "es" | "en";
  /** REQ-11410: casilla del padre, madre o tutor (solo cuenta con boletos de menor). */
  guardian?: boolean;
}

/** Cuerpo del POST /api/bigbus/compra desde el estado de la caja de compra (unidades en 0 no se mandan). */
// REQ-3423
export function buildPurchaseBody(s: BuyState) {
  return {
    ref: s.ref,
    productId: s.productId,
    optionId: s.optionId,
    date: s.date,
    units: Object.entries(s.qty)
      .filter(([, n]) => n > 0)
      .map(([id, quantity]) => ({ id, quantity })),
    firstName: s.firstName.trim(),
    lastName: s.lastName.trim(),
    email: s.email.trim(),
    phone: s.phone.trim(),
    language: s.language,
    consent: s.consent,
    guardian: s.guardian === true, // REQ-11410
  };
}

/** Precio sin Intl (render determinista, INC-001): «USD 49» o «USD 49.50». */
export function plainPrice(p: { amount: number; currency: string } | null): string {
  if (!p) return "";
  return `${p.currency} ${Number.isInteger(p.amount) ? p.amount : p.amount.toFixed(2)}`;
}

type Unit = PlanOption["units"][number];

/** La caja abre con 2 adultos; sin unidad de adulto, 2 de la primera. */
// REQ-3423
export function defaultQty(units: Unit[]): Record<string, number> {
  const main = units.find((u) => u.type === "ADULT") ?? units[0];
  return Object.fromEntries(units.map((u) => [u.id, u === main ? 2 : 0]));
}

const UNIT_NAMES: Record<string, Record<string, string>> = {
  ADULT: { es: "Adulto", en: "Adult", pt: "Adulto", fr: "Adulte", de: "Erwachsener", it: "Adulto" },
  CHILD: { es: "Niño", en: "Child", pt: "Criança", fr: "Enfant", de: "Kind", it: "Bambino" },
  YOUTH: { es: "Joven", en: "Youth", pt: "Jovem", fr: "Jeune", de: "Jugendlicher", it: "Ragazzo" },
  INFANT: { es: "Bebé", en: "Infant", pt: "Bebê", fr: "Bébé", de: "Baby", it: "Neonato" },
  SENIOR: { es: "Adulto mayor", en: "Senior", pt: "Idoso", fr: "Senior", de: "Senior", it: "Senior" },
  STUDENT: { es: "Estudiante", en: "Student", pt: "Estudante", fr: "Étudiant", de: "Student", it: "Studente" },
  FAMILY: { es: "Familia", en: "Family", pt: "Família", fr: "Famille", de: "Familie", it: "Famiglia" },
};

// REQ-3423, REQ-11948
export function unitLabel(u: Unit, lang: string): string {
  const name = UNIT_NAMES[u.type]?.[lang] ?? u.name;
  return u.minAge != null && u.maxAge != null ? `${name} (${u.minAge}–${u.maxAge})` : name;
}

/** Ventrata llama «DEFAULT» a la opción única: se muestra el producto. */
// REQ-3423
export function optionLabel(product: string, option: string): string {
  return option === "DEFAULT" ? product : `${product} · ${option}`;
}

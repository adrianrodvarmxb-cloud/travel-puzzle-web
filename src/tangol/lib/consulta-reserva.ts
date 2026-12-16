/**
 * REQ-11452 · REQ-11453 (frente #1206; INC-036, reincidencia): cómo se consulta `GetBookingDetails` y cómo se muestra
 * su respuesta cruda sin datos personales. Puro: sin red ni base.
 *
 * Hecho (15-12-2026): con folio SOL-… + OX juntos, el candado recibió algo distinto de «canceled» para OX2528, que
 * Tangol ya había cancelado, y salió «Hoy es tu tour». Por folio solo Tangol responde «unknown» a las reservas reales
 * (REQ-11337). Por eso el número de Tangol (OX…) va SOLO primero; si no aclara, se reintenta con ambos y al final con
 * el folio.
 */

export interface ConsultaReserva {
  bookingReference?: string;
  bookingConfirmation?: string;
}

/** Orden de consulta: solo OX → OX + folio → solo folio (sin OX, solo el folio). */
// REQ-11453
export function variantesConsulta(ref: string | null | undefined, ox: string | null | undefined): ConsultaReserva[] {
  const r = ref?.trim() || null;
  const c = ox?.trim() || null;
  const out: ConsultaReserva[] = [];
  if (c) out.push({ bookingConfirmation: c });
  if (c && r) out.push({ bookingReference: r, bookingConfirmation: c });
  if (r) out.push({ bookingReference: r });
  return out;
}

/** Nombre corto de la variante para el log y el diagnóstico. */
// REQ-11453
export function etiquetaConsulta(q: ConsultaReserva): "solo OX" | "OX + referencia" | "solo referencia" | "vacía" {
  if (q.bookingConfirmation && q.bookingReference) return "OX + referencia";
  if (q.bookingConfirmation) return "solo OX";
  if (q.bookingReference) return "solo referencia";
  return "vacía";
}

/** Si Tangol devuelve OTRA confirmación que la consultada, la respuesta no es de esta reserva. */
// REQ-11453
export function coincideConfirmacion(d: { bookingConfirmation: string | null }, ox: string | null | undefined): boolean {
  const c = ox?.trim();
  if (!c || !d.bookingConfirmation) return true;
  return d.bookingConfirmation.trim().toUpperCase() === c.toUpperCase();
}

/** Campos con datos personales del viajero o del contacto (nombre, correo, teléfono, documento, nacimiento, hotel). */
const PERSONAL = /name|mail|phone|tel|doc|birth|passport|gender|nationality|hotel|pickup|comment|address|pax(?!.*(count|qty))|traveller|traveler/i;
/** Neto, comisión y credenciales: la pasarela ya los quita; aquí se quitan otra vez por si acaso. */
const SECRETO = /nett|commission|user(email|pwd)|apikey|resellerid/i;
/** Lo que sí se muestra tal cual aunque el nombre se parezca a algo personal. */
const SEGURO = new Set(["BookingReference", "BookingConfirmation", "ExternalReference", "TourName", "TourOptionDescription", "TourDescription"]);

/**
 * Copia de la respuesta cruda de `GetBookingDetails` para imprimir en el diagnóstico: deja Status, referencias, fechas,
 * montos de venta y errores; oculta datos personales y quita neto y comisión. Los correos sueltos en textos se tapan.
 */
// REQ-11452
export function enmascararDetalles(v: unknown, clave = ""): unknown {
  if (typeof v === "string") return v.replace(/[^\s@]+@[^\s@]+/g, "[correo]");
  if (Array.isArray(v)) return PERSONAL.test(clave) && !SEGURO.has(clave) ? `[oculto: ${v.length}]` : v.map((x) => enmascararDetalles(x, clave));
  if (!v || typeof v !== "object") return v;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v)) {
    if (SECRETO.test(k)) continue;
    if (PERSONAL.test(k) && !SEGURO.has(k)) {
      out[k] = val === null || val === undefined || val === "" ? val : Array.isArray(val) ? `[oculto: ${val.length}]` : "[oculto]";
      continue;
    }
    out[k] = enmascararDetalles(val, k);
  }
  return out;
}

/** Variantes del diagnóstico de solo lectura: las tres, aunque una ya aclare (para comparar qué contesta Tangol). */
// REQ-11452
export function variantesDiagnostico(ref: string | null | undefined, ox: string | null | undefined): ConsultaReserva[] {
  return variantesConsulta(ref, ox);
}

/** Bloque de texto de una variante del diagnóstico: consulta, respuesta cruda enmascarada e interpretación. */
// REQ-11452
export function bloqueDiagnostico(
  q: ConsultaReserva,
  r: { crudo: unknown; interpretado: { status: string; statusCrudo?: string | null; errorTangol?: string | null; bookingConfirmation: string | null; travelDate: string | null } } | { error: string },
): string {
  const cab = `── GetBookingDetails · ${etiquetaConsulta(q)} (bookingReference=${q.bookingReference ?? "-"}, bookingConfirmation=${q.bookingConfirmation ?? "-"})`;
  if ("error" in r) return [cab, `Error de la pasarela o de Tangol: ${enmascararDetalles(r.error)}`, `parseBookingDetails: (no aplica: no hubo respuesta)`].join("\n");
  const i = r.interpretado;
  const claves = r.crudo && typeof r.crudo === "object" ? Object.keys(r.crudo as object).join(", ") || "(objeto vacío)" : `(no es objeto: ${Array.isArray(r.crudo) ? "lista" : typeof r.crudo})`;
  return [
    cab,
    `Claves de la respuesta: ${claves}`,
    "Respuesta cruda (sin datos personales):",
    JSON.stringify(enmascararDetalles(r.crudo), null, 2),
    `parseBookingDetails → status=${i.status} · Status crudo=${JSON.stringify(i.statusCrudo ?? null)} · confirmación=${i.bookingConfirmation ?? "-"} · fecha=${i.travelDate ?? "-"}${i.errorTangol ? ` · error Tangol=${i.errorTangol}` : ""}`,
  ].join("\n");
}

/**
 * REQ-10798 · Operador y asistencia en destino en la confirmación y el voucher (dictamen del abogado del 19-11-2026,
 * punto 14; cláusula 1.3 del acuerdo con Tangol, firmado el 9-12-2026). Puro: sin I/O.
 * La ficha ya dice quién opera (REQ-10651/REQ-11118). Aquí van, además, los datos de contacto y asistencia operativa
 * en destino que el proveedor autoriza a mostrar al pasajero. Solo datos para el pasajero: nunca netos, cuentas,
 * contactos internos ni acuerdos (CLAUDE.md, expediente de proveedor).
 * Proveedor nuevo = una entrada más en `DESTINATION_ASSISTANCE` (regla de todos los proveedores, REQ-10709).
 */

export type AssistanceLang = "es" | "en";

export interface DestinationAssistance {
  /** Nombre del operador que se dice al pasajero. */
  operator: string;
  /** Teléfono de emergencias 24 h, internacional (+…). */
  emergencyPhone: string;
  /** WhatsApp de asistencia, internacional (+…); null si no hay. */
  whatsapp: string | null;
  /** De dónde sale el dato (auditoría). */
  source: string;
}

// REQ-10798
export const DESTINATION_ASSISTANCE: Readonly<Record<string, DestinationAssistance>> = {
  tangol: {
    operator: "Tangol Tours",
    emergencyPhone: "+54 9 11 4991-4035",
    whatsapp: "+54 9 11 6235-9999",
    source: "Acuerdo Tangol v4.1, cláusula 1.3 (firmado 9-12-2026); números confirmados por Hernán Garriga el 1-12-2026",
  },
};

/** Datos de asistencia del proveedor, o null si no tiene (entonces no se pinta nada). */
// REQ-10798
export function assistanceFor(providerId: string | null | undefined): DestinationAssistance | null {
  const id = providerId?.trim().toLowerCase();
  return id ? DESTINATION_ASSISTANCE[id] ?? null : null;
}

const digits = (phone: string): string => phone.replace(/\D/g, "");

/** Enlaces para tocar: `tel:` y `https://wa.me/`. */
// REQ-10798
export function assistanceLinks(a: DestinationAssistance): { tel: string; whatsapp: string | null } {
  return { tel: `tel:+${digits(a.emergencyPhone)}`, whatsapp: a.whatsapp ? `https://wa.me/${digits(a.whatsapp)}` : null };
}

const T = {
  es: { operator: "Opera en destino", help: "Asistencia en destino (emergencias 24 h)", wa: "WhatsApp" },
  en: { operator: "Operated on site by", help: "On-site assistance (24 h emergencies)", wa: "WhatsApp" },
} as const;

/** Filas [etiqueta, valor] para la confirmación y el voucher; vacío si el proveedor no tiene datos. */
// REQ-10798
export function assistanceRows(providerId: string | null | undefined, lang: AssistanceLang): [string, string][] {
  const a = assistanceFor(providerId);
  if (!a) return [];
  const t = T[lang];
  const help = a.whatsapp ? `${a.emergencyPhone} · ${t.wa} ${a.whatsapp}` : a.emergencyPhone;
  return [[t.operator, a.operator], [t.help, help]];
}

/**
 * REQ-11413: solo la fila «Opera en destino» (sin teléfonos). En los vouchers el teléfono va aparte, en el bloque
 * «solo el día del tour» (`telefono-dia-tour.ts`); el WhatsApp del operador ya no se da al cliente: todo lo demás va por Mila.
 */
// REQ-11413
export function operatorRows(providerId: string | null | undefined, lang: AssistanceLang): [string, string][] {
  const a = assistanceFor(providerId);
  return a ? [[T[lang].operator, a.operator]] : [];
}

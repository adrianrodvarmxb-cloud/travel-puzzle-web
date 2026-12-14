/**
 * REQ-11133 · Cómo nombran al operador el voucher y el correo de confirmación de cualquier proveedor: el literal del
 * dictamen del abogado (punto 10, REQ-10794), «Servicio operado en destino por: X». La web y Mila dicen «Operado por X»
 * (REQ-11118, REQ-11125); esto es solo para voucher, confirmación y recordatorios. Puro, sin dependencias: lo usan
 * también los lectores de la ficha (`ficha/lib/readers/email.ts`).
 */

// REQ-11133
export const OPERADO_EN_DESTINO: Readonly<Record<string, string>> = {
  es: "Servicio operado en destino por",
  en: "Service operated locally by",
  pt: "Serviço operado no destino por",
  fr: "Service opéré sur place par",
  de: "Vor Ort durchgeführt von",
  it: "Servizio operato in loco da",
};

const etiqueta = (lang: string) => OPERADO_EN_DESTINO[lang] ?? OPERADO_EN_DESTINO.en;

/** «Servicio operado en destino por: X»; null si no hay nombre (nunca se inventa). */
// REQ-11133
export function lineaOperador(operador: string | null | undefined, lang: string): string | null {
  const n = operador?.trim();
  return n ? `${etiqueta(lang)}: ${n}` : null;
}

/** La misma línea como fila [etiqueta, valor] de la tabla del voucher; vacío si no hay nombre. */
// REQ-11133
export function filaOperador(operador: string | null | undefined, lang: string): [string, string][] {
  const n = operador?.trim();
  return n ? [[etiqueta(lang), n]] : [];
}

/**
 * REQ-10794: el operador en destino de una reserva, de sus fuentes en orden: el operador del tour del proveedor
 * (`Tour.providerTitle`) y, si no, la agencia del viaje (`Trip.agency.name`). null si ninguna lo trae (un viaje propio
 * sin agencia no tiene operador que nombrar: no se inventa).
 */
// REQ-10794
export function operadorDeFuentes(f: { tour?: string | null; agencia?: string | null }): string | null {
  return f.tour?.trim() || f.agencia?.trim() || null;
}

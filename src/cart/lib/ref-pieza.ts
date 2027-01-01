/**
 * REQ-11701 (dictamen 21-12-2026, punto 3): una pieza autorizada del carrito ante su prestador. La referencia de su
 * solicitud (ReservaSolicitud.ref) es el folio del viaje más el número de la pieza; lo que se le pide sale solo de lo
 * que el cliente autorizó. El nombre del viajero no se inventa: si el convenio lo pide, sale como «pendiente».
 */
import type { ViajeSolicitado } from "@/reservas-proveedor/lib/viaje";
import type { LineaAutorizada } from "./autorizacion-viaje";

export interface Personas { adults: number; children: number }
export interface PiezasAutorizadas { lineas: LineaAutorizada[]; servicios: Record<string, string>; personas?: Record<string, Personas>; titular?: { nombre: string; apellidos: string }; /** REQ-12529: ruta de la ficha por pieza. */ fichas?: Record<string, string> }

// REQ-11701
export const refDePieza = (folio: string, n: number) => `${folio}-${n}`;

// REQ-11701: solo el formato del folio del carrito (TPV-fecha-8 hex); el folio de una reserva con retención nunca entra.
export function leerRefPieza(ref: string): { folio: string; n: number } | null {
  const m = /^(?:TP-)?(TPV-\d{8}-[0-9A-F]{8})-([1-9]\d?)$/.exec((ref ?? "").trim().toUpperCase());
  return m ? { folio: m[1], n: Number(m[2]) } : null;
}

// REQ-11701
export function viajeDePieza(ref: string, a: PiezasAutorizadas): { linea: LineaAutorizada; viaje: ViajeSolicitado } | null {
  const r = leerRefPieza(ref);
  const linea = r ? a.lineas[r.n - 1] : undefined;
  const p = linea ? a.personas?.[linea.itemId] : undefined;
  if (!r || !linea || !p || !(p.adults > 0)) return null;
  return { linea, viaje: {
    ref: refDePieza(r.folio, r.n), tripTitle: a.servicios[linea.itemId] ?? linea.itemId, optionName: null, date: linea.fecha, endDate: null, time: "",
    adults: p.adults, children: p.children || 0, infants: 0, firstName: a.titular?.nombre ?? "", lastName: a.titular?.apellidos ?? "", hotel: "",
  } };
}

/**
 * REQ-12461 · Candado antes del checkout de Travelzee: su checkout confirma solo si la cuenta tiene crédito, así que
 * no se llama sin el alta del proveedor, el pago del cliente, nuestro folio y el mismo precio que se cobró. Puro.
 */
import { tourPermite } from "@/proveedores/lib/publicacion";
import type { Canasta } from "./flujo";

export interface SolicitudReserva {
  /** El cliente ya pagó (o su retención ya se cobró). */
  pagado: boolean;
  referencia: string;
  /** Reserva ya creada para este folio: no se crea otra. */
  bookingId: number | null;
  cotizado: { total: number; moneda: "GBP" | "EUR" };
  canasta: Canasta;
}

// REQ-12461: null = se puede llamar al checkout.
export function motivoNoReservar(s: SolicitudReserva, permite: typeof tourPermite = tourPermite): string | null {
  if (!permite("eurowelcome", "reservar")) return "Eurowelcome no pasa el candado de publicación";
  if (s.bookingId !== null) return "El folio ya tiene reserva";
  if (!s.pagado) return "Falta el pago del cliente";
  if (!s.referencia.trim()) return "Falta nuestro folio";
  const { total, moneda } = s.canasta;
  if (total === null || moneda !== s.cotizado.moneda || total > s.cotizado.total) return "El precio de la canasta no es el que se cobró";
  return null;
}

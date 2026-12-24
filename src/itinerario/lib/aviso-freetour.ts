/** Puro · REQ-12283: el aviso a Mila de una reserva de free tour (su folio es el número de la reserva). */
import { horaMila, telefonoMila, type CuerpoAvisoMila } from "@/reservas-proveedor/lib/aviso-cliente";

export function avisoFreetour(r: { refNumber: string; phone?: string | null; firstName: string; eventDate?: string | null }, titulo: string, idioma: CuerpoAvisoMila["idioma"]): CuerpoAvisoMila | null {
  const telefono = telefonoMila(r.phone ?? "");
  if (!telefono) return null;
  const hora = horaMila(r.eventDate?.slice(11));
  return { negocio: "travel-puzzle", folio: r.refNumber, estado: "confirmada", telefono, idioma, nombre: r.firstName.slice(0, 60), viaje: titulo.slice(0, 200),
    ...(r.eventDate && { fecha: r.eventDate.slice(0, 10) }), ...(hora && { hora }), confirmacion: r.refNumber };
}

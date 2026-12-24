/**
 * Puro · REQ-12279 · REQ-12280 (PO 23-12-2026): el itinerario digital de lo que el viajero compró, por día, con las
 * reglas de cada proveedor (foto solo con permiso escrito, crédito, operador en destino).
 */
import { detalleDeFicha, type DetalleLang, type FichaParaDetalle } from "@/acompanamiento/lib/detalle";
import { lineaOperador } from "@/booking/lib/operado-en-destino";
import { proveedorDeAgencia, proveedorDeTour } from "@/proveedores/lib/publicacion";

export type FichaItinerario = FichaParaDetalle & { gallery: { url: string }[]; includes: string[]; operator: string | null };
export type EstadoPieza = "confirmada" | "pendiente" | "cancelada";

export interface Pieza {
  ref: string; titulo: string; opcion: string | null;
  fecha: string; fechaFin: string | null; hora: string | null;
  estado: EstadoPieza; hotel: string | null;
  /** `Trip.agencyId` o `Tour.providerId`; null = viaje propio. */
  proveedor: string | null;
  /** Operador cuando la ficha no lo trae (guía del free tour). */
  operador: string | null;
  ficha: FichaItinerario | null;
  avisos: string[];
  /** REQ-12280: adicionales elegidos en la solicitud (solo esa línea de las notas). */
  extras?: string | null;
}

export interface PiezaVista {
  ref: string; titulo: string; opcion: string | null; hora: string | null; fechaFin: string | null; estado: EstadoPieza;
  hotel: string | null; extras: string | null; ciudad: string | null; foto: string | null; credito: string | null; punto: string | null; mapa: string | null;
  duracion: string | null; incluye: string[]; queLlevar: string[]; operador: string | null; avisos: string[];
}
export interface Dia { fecha: string; piezas: PiezaVista[] }

// shortcut: dos proveedores piden crédito en la foto; si crece, pasa al registro de publicacion.ts.
const CREDITO: Record<string, string> = { "fantastica-china": "Fantástica China", "jordan-experience": "Jordan Experience" };

// REQ-12280
function vista(p: Pieza, lang: DetalleLang): PiezaVista {
  const alta = proveedorDeAgencia(p.proveedor) ?? proveedorDeTour(p.proveedor);
  // Viaje propio (sin proveedor) o alta con permiso de contenido por escrito; sin alta, sin foto.
  const conPermiso = !p.proveedor || !!alta?.mostrar.permisoContenido;
  const viva = p.estado !== "cancelada";
  const d = p.ficha ? detalleDeFicha(p.ficha, p.opcion, lang) : null;
  const foto = viva && conPermiso ? (p.ficha?.gallery[0]?.url ?? null) : null;
  return {
    ref: p.ref, titulo: p.titulo, opcion: p.opcion, hora: p.hora, fechaFin: p.fechaFin, estado: p.estado, hotel: p.hotel, avisos: p.avisos, extras: p.extras ?? null,
    ciudad: d?.ciudad ?? null, foto, credito: foto && alta && CREDITO[alta.id] ? `${lang === "en" || lang === "fr" ? "Photo" : "Foto"}: ${CREDITO[alta.id]}` : null,
    punto: viva ? (d?.puntoEncuentro ?? null) : null, mapa: viva ? (d?.mapsUrl ?? null) : null, duracion: d?.duracion ?? null,
    incluye: p.ficha?.includes ?? [], queLlevar: d?.queLlevar ?? [], operador: lineaOperador(p.ficha?.operator ?? p.operador, lang),
  };
}

// REQ-12279
export function itinerario(piezas: Pieza[], lang: DetalleLang): Dia[] {
  const dias = new Map<string, PiezaVista[]>();
  for (const p of [...piezas].sort((a, b) => `${a.fecha} ${a.hora ?? "99"}`.localeCompare(`${b.fecha} ${b.hora ?? "99"}`))) {
    dias.set(p.fecha, [...(dias.get(p.fecha) ?? []), vista(p, lang)]);
  }
  return [...dias].map(([fecha, ps]) => ({ fecha, piezas: ps }));
}

/** Los días terminados (antes de ayer, por el huso) van al final: lo que sigue se ve primero. */
// REQ-12281
export function ordenarDias(dias: Dia[], al: string): Dia[] {
  const corte = new Date(Date.parse(`${al}T00:00:00Z`) - 24 * 3600_000).toISOString().slice(0, 10);
  const pasado = (d: Dia) => Number([d.fecha, ...d.piezas.map((p) => p.fechaFin ?? "")].sort().at(-1)! < corte);
  return [...dias].sort((a, b) => pasado(a) - pasado(b));
}

/**
 * REQ-11959: formato y temas que el PO aprobó al revisar el catálogo a mano (REQ-1317). Puro.
 * A diferencia de REQ-11812, sustituye cualquier formato de pago (también traslado, entradas o autoguiado).
 */
import raw from "../data/revision-catalogo.json";
import { FORMATOS, type Formato } from "./types";

export const REVISION = raw as { nota: string; firma: string; tours: Record<string, string[]>; viajes: Record<string, string[]>; sinTemas: Record<string, string[]> };

const porId = (grupos: Record<string, string[]>) => new Map<string, Formato>(
  Object.entries(grupos).flatMap(([formato, ids]) => ((FORMATOS as readonly string[]).includes(formato) ? ids.map((id) => [id, formato as Formato] as const) : [])),
);
const TOURS = porId(REVISION.tours);
const VIAJES = porId(REVISION.viajes);

// REQ-11959
export const formatoTourRevisado = (id: string | null | undefined): Formato | null => (id && TOURS.get(id)) || null;
// REQ-11959
export const formatoViajeRevisado = (id: string | null | undefined): Formato | null => (id && VIAJES.get(id)) || null;
// REQ-11959
export const sinTema = (tema: string, id: string | null | undefined): boolean => !!id && !!REVISION.sinTemas[tema]?.includes(id);

/**
 * REQ-11812: formato que el PO firmó tour por tour (lista de dudas de REQ-1252). Puro. La clave es `Tour.id`.
 * Solo sustituye a un recorrido guiado: un free tour, un traslado o unas entradas siguen con su regla.
 */
import raw from "../data/clasificacion-firmada.json";
import { FORMATOS, type Formato, type FormatoOEstado } from "./types";

export const FIRMA_TOURS = raw as { nota: string; firma: string; tours: Record<string, Record<string, string>> };

const POR_ID = new Map<string, Formato>(
  Object.entries(FIRMA_TOURS.tours).flatMap(([formato, refs]) =>
    (FORMATOS as readonly string[]).includes(formato) ? Object.values(refs).map((id) => [id, formato as Formato] as const) : [],
  ),
);

export const GUIADOS: ReadonlySet<FormatoOEstado> = new Set(["caminata", "visita-guiada", "tour", "excursion-dia", "experiencia-unica", "circuito"]);

// REQ-11812
export function formatoTourFirmado(tourId: string | null | undefined): Formato | null {
  return (tourId && POR_ID.get(tourId)) || null;
}

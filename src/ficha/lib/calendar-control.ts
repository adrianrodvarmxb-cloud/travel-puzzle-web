/**
 * REQ-10925 (paridad con la plantilla vieja, REQ-10911) · Qué ficha lleva el calendario en vivo de FREETOUR como
 * control de reserva del panel (plan §3, control `calendar` de `panel-plan.ts`). Puro: decide a partir del modelo;
 * el componente que pinta el calendario (eventos en vivo, E2) se registra en la página por props (OCP, DIP).
 * Solo FREETOUR con reserva por calendario y un id numérico del proveedor (`freetourSourceId`); si no, null y el
 * panel cae al asesor como hoy (INC-020: nunca el control de otro proveedor).
 */
import type { FichaModel } from "./model";
import { FREETOUR_PROVIDER } from "./blocks";
import { freetourSourceId } from "@/tours/lib/provider-source";

export interface FreetourCalendarSource {
  /** Id de la fila `Tour` (el calendario de hoy guarda la fecha elegida por este id). */
  tourId: string;
  /** Id del tour en FREETOUR (`externalId`), con el que `/api/freetour/tours/{id}/events` trae las fechas en vivo. */
  sourceId: number;
}

/** Fuente del calendario en vivo de un free tour; null = sin calendario (el panel sigue con el asesor). */
// REQ-10925
export function freetourCalendarSource(f: Pick<FichaModel, "provider" | "id" | "externalRef" | "booking">): FreetourCalendarSource | null {
  if (f.provider !== FREETOUR_PROVIDER || f.booking.mode !== "calendar") return null;
  const n = /^\d+$/.test(f.externalRef) ? Number(f.externalRef) : null;
  const sourceId = freetourSourceId(f.provider, n);
  return sourceId === null || !f.id ? null : { tourId: f.id, sourceId };
}

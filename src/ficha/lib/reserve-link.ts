/**
 * REQ-11326 · Botón «Lo quiero» (REQ-11788; antes «Reservar») de la ficha de Tangol hacia el paso de reserva único `/reservar/<slug>` (REQ-10958,
 * REQ-10959, REQ-10962, REQ-10964). Hasta hoy el plan del panel pedía `request-form` para Tangol (modo `request`,
 * cobra Travel Puzzle) pero nadie registraba ese control y el panel caía al asesor: el visitante no tenía cómo llegar
 * a pagar en línea. Puro: decide solo con el modelo de la ficha y si el flujo único está encendido para el host
 * (`bookingFlowUnicoOn`, REQ-10952); no lee `process.env`. Solo Tangol con id numérico y slug; nunca el control de
 * otro proveedor (INC-020).
 */
import type { FichaModel } from "./model";
import { LO_QUIERO, SIGUE_FECHA } from "./lo-quiero"; // REQ-11788
import { bookingPagePath } from "@/booking/lib/flow-page";

const TANGOL = "tangol";

export interface ReserveLink {
  href: string;
  label: string;
  /** REQ-11788: qué se elige en el siguiente paso. */
  sigue: string;
}

/** Enlace al paso de reserva de un tour de Tangol; null = sin botón (el panel sigue con el asesor). */
// REQ-11326
export function tangolReserveLink(
  f: Pick<FichaModel, "provider" | "externalRef" | "booking" | "slug" | "lang">,
  flowOn: boolean,
): ReserveLink | null {
  if (!flowOn) return null;
  if (f.provider.trim().toLowerCase() !== TANGOL || f.booking.mode !== "request") return null;
  const id = /^\d+$/.test(f.externalRef) ? Number(f.externalRef) : 0;
  if (!Number.isInteger(id) || id <= 0) return null;
  const slug = (f.slug ?? "").trim();
  if (!slug) return null;
  return { href: bookingPagePath(slug), label: LO_QUIERO[f.lang] ?? LO_QUIERO.es, sigue: SIGUE_FECHA[f.lang] ?? SIGUE_FECHA.es };
}

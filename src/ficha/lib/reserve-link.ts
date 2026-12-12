/**
 * REQ-11326 · Botón «Reservar» de la ficha de Tangol hacia el paso de reserva único `/reservar/<slug>` (REQ-10958,
 * REQ-10959, REQ-10962, REQ-10964). Hasta hoy el plan del panel pedía `request-form` para Tangol (modo `request`,
 * cobra Travel Puzzle) pero nadie registraba ese control y el panel caía al asesor: el visitante no tenía cómo llegar
 * a pagar en línea. Puro: decide solo con el modelo de la ficha y si el flujo único está encendido para el host
 * (`bookingFlowUnicoOn`, REQ-10952); no lee `process.env`. Solo Tangol con id numérico y slug; nunca el control de
 * otro proveedor (INC-020).
 */
import type { FichaLang, FichaModel } from "./model";
import { bookingPagePath } from "@/booking/lib/flow-page";

const TANGOL = "tangol";

export interface ReserveLink {
  href: string;
  label: string;
}

const LABEL: Record<FichaLang, string> = {
  es: "Reservar",
  en: "Book now",
  pt: "Reservar",
  fr: "Réserver",
  de: "Jetzt buchen",
  it: "Prenota",
};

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
  return { href: bookingPagePath(slug), label: LABEL[f.lang] ?? LABEL.es };
}

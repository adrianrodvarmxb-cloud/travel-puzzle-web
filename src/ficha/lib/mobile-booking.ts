/**
 * REQ-11159 · Celular en la ficha única de un tour: qué hace la barra fija y si el panel se pinta en celular. Antes de
 * la ficha única (plantilla vieja, `TourDetailClient`), en celular el calendario de FREETOUR quedaba bajo el contenido y
 * la barra saltaba a `#disponibilidad`, de donde salen las reservas gratis y de pago (/events/{id}). La plantilla única
 * dejaba la barra siempre en el asesor y el panel oculto en celular: sin calendario no había reserva. Puro: decide solo
 * desde el plan del panel y los controles registrados (OCP); sin calendario, el asesor como hoy (Tangol, REQ-10573).
 */
import type { PanelPlan } from "./panel-plan";

export interface MobileBooking {
  /** Modo de `TourMobileBar`: "calendar" salta a `#disponibilidad`; "advisor" abre WhatsApp. */
  barMode: "calendar" | "advisor";
  /** true = el panel (con el calendario) se pinta también en celular, debajo del contenido. */
  panelOnMobile: boolean;
}

// REQ-11159 REQ-11327
export function mobileBooking(plan: Pick<PanelPlan, "control">, registered: Partial<Record<PanelPlan["control"], unknown>>): MobileBooking {
  const calendar = plan.control === "calendar" && Boolean(registered.calendar);
  // REQ-11327: con el botón «Reservar» de Tangol registrado, el panel se pinta en celular y la barra salta a él («Reservar»).
  const reserve = plan.control === "request-form" && Boolean(registered["request-form"]);
  const on = calendar || reserve;
  return { barMode: on ? "calendar" : "advisor", panelOnMobile: on };
}

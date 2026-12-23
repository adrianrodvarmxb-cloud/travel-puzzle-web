import { splitLocale } from "@/i18n/lib/path";

/** Pasos del embudo y enlaces privados de GA4. Puro. */
export type PasoEmbudo = "buscar" | "ficha_vista" | "reserva_iniciada";

// REQ-EMB: el paso del embudo que corresponde a la ruta (pago_completado lo marca la página de pago).
export function eventoEmbudo(path: string, search: string): PasoEmbudo | null {
  const [seccion, a, b, c] = splitLocale(path).rest.split("/").filter(Boolean);
  if (seccion === "tours") return a ? "ficha_vista" : new URLSearchParams(search).get("search") ? "buscar" : null;
  if ((seccion === "viajes" && b) || (seccion === "destinos" && c)) return "ficha_vista";
  return seccion === "reservar" && a ? "reserva_iniciada" : null;
}

// REQ-11897: GA nunca recibe el token de «Mi reserva», baja o lista de espera, ni las firmas de reseñas, ni el folio del carrito.
export function ubicacionSegura(href: string): string {
  const u = new URL(href);
  u.pathname = u.pathname.replace(/\/(reserva|baja|lista-de-espera)\/[^/]+/, "/$1/privado");
  if (/\/((reserva|baja|lista-de-espera)\/privado|resenas\/(viaje|moderar)|arma-tu-viaje|mi-cuenta)/.test(u.pathname)) u.search = "";
  return u.toString();
}

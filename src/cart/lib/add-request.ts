/**
 * REQ-11163 (ola 10) · «Agregar a mi viaje» desde la ficha: lo que el navegador manda a `/api/arma-tu-viaje/carrito`
 * y cómo se lee la respuesta. Puro: sin `fetch`, sin reloj, sin idioma del navegador. Nunca manda un precio: el monto
 * lo pone el servidor desde la ficha (`pricedPieceFrom`). La validación es la misma de la ruta (`parseCartRequest`).
 */
import { parseCartRequest, type FichaSource } from "./priced-piece";

// REQ-11396: textos, revisión del formulario y aviso viven en ./add-form (sin zod); se reexportan aquí sin cambios.
import { addFormCopy, addRequestDraft, type AddForm, type AddLocator } from "./add-form";
export { addFormCopy, addResultMessage, type AddForm, type AddFormCopy, type AddLocator } from "./add-form";

/** Cuerpo del POST o el mensaje para el viajero; solo pasa lo que la ruta aceptaría. */
// REQ-11163
export function addRequestBody(loc: AddLocator, ref: string, form: AddForm): { ok: true; body: Record<string, unknown> } | { ok: false; error: string } {
  const c = addFormCopy(loc.lang);
  const draft = addRequestDraft(loc, ref, form);
  if (!draft.ok) return draft;
  const parsed = parseCartRequest(draft.body);
  return parsed.ok ? draft : { ok: false, error: c.failed };
}

/** Qué ficha es, para la ruta del carrito; null si el slug no lo aceptaría la ruta (entonces no se monta «Agregar»). */
// REQ-11163
export function addLocator(source: FichaSource, slug: string, lang: string): AddLocator | null {
  const loc: AddLocator = { source, slug, lang: lang === "en" ? "en" : "es" };
  return /^[a-z0-9][a-z0-9-]{0,159}$/.test(slug) ? loc : null;
}

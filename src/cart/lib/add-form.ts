/**
 * REQ-11163 · «Agregar a mi viaje»: textos del formulario, revisión de lo que escribe el viajero y aviso de la respuesta.
 * REQ-11396: separado de add-request.ts para que el formulario de la ficha no baje zod (la validación de la ruta,
 * `parseCartRequest`) al abrir la página; esa validación se pide al enviar. add-request.ts reexporta todo. Puro.
 */
import type { FichaSource } from "./priced-piece";

export type Lang = "es" | "en";
export interface AddLocator { source: FichaSource; slug: string; lang: Lang }
/** Lo que el viajero escribe en el formulario (textos tal cual de los `<input>`). */
export interface AddForm { date: string; adults: string; children: string; /** REQ-11410 */ guardian?: boolean; /** REQ-11723 */ optionId?: string; addonIds?: string[] }

const COPY = {
  es: {
    date: "Fecha", adults: "Adultos", children: "Menores", confirm: "Agregar", cancel: "Cancelar", view: "Ver mi viaje", href: "/arma-tu-viaje",
    sending: "Agregando…", noDate: "Elige la fecha.", people: "Indica cuántas personas viajan (1 a 20 adultos).",
    guardian: "Como viaja un menor, marca la confirmación del padre, madre o tutor.",
    added: "Listo: se agregó a tu viaje.", pickAbove: "Elige la fecha en el formulario de arriba y vuelve a tocar el botón.", off: "Por ahora no se puede agregar a tu viaje.", failed: "No se pudo agregar a tu viaje. Intenta de nuevo.",
  },
  en: {
    date: "Date", adults: "Adults", children: "Children", confirm: "Add", cancel: "Cancel", view: "See my trip", href: "/arma-tu-viaje",
    sending: "Adding…", noDate: "Choose a date.", people: "Tell us how many people are travelling (1 to 20 adults).",
    guardian: "Since a minor is travelling, tick the parent or guardian confirmation.",
    added: "Done: added to your trip.", pickAbove: "Choose the date in the form above, then tap the button again.", off: "Adding to your trip isn't available right now.", failed: "We couldn't add it to your trip. Please try again.",
  },
} as const;

export type AddFormCopy = (typeof COPY)[Lang];

// REQ-11163
export function addFormCopy(lang: Lang): AddFormCopy {
  return lang === "en" ? COPY.en : COPY.es;
}

/** REQ-11728: lo elegido en la ficha pasa al formulario; un boleto que ya no se ofrece no cambia el que está puesto. */
export function addFormFromFicha(e: { date: string; optionId: string; adults: number; children: number; addonIds: string[] }, optionIds: string[]): { date: string; adults: string; children: string; optionId: string | null; addonIds: string[] } {
  return { date: e.date, adults: String(e.adults), children: String(e.children), optionId: optionIds.includes(e.optionId) ? e.optionId : null, addonIds: e.addonIds };
}

/**
 * REQ-12363: qué hace «Agregar a mi viaje» según lo ya elegido en el formulario de la ficha, para no pedirlo dos veces:
 * sin formulario, el suyo; sin fecha, al campo de arriba; con menores, solo la casilla del tutor (REQ-11410).
 */
export function pasoAgregar(e: { date: string; children: number } | null): "pedir" | "falta-fecha" | "tutor" | "directo" {
  if (!e) return "pedir";
  if (!e.date) return "falta-fecha";
  return e.children > 0 ? "tutor" : "directo";
}

const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const int = (s: string) => (/^-?\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);

/** Cuerpo del POST con las revisiones del formulario (fecha y personas), antes de la validación de la ruta. */
// REQ-11163 REQ-11396
export function addRequestDraft(loc: AddLocator, ref: string, form: AddForm): { ok: true; body: Record<string, unknown> } | { ok: false; error: string } {
  const c = addFormCopy(loc.lang);
  if (!isDay(form.date)) return { ok: false, error: c.noDate };
  const adults = int(form.adults);
  const children = form.children.trim() === "" ? 0 : int(form.children);
  if (!(adults >= 1 && adults <= 20) || !(children >= 0 && children <= 20)) return { ok: false, error: c.people };
  // REQ-11410: con menores, la casilla del padre, madre o tutor es obligatoria.
  if (children > 0 && form.guardian !== true) return { ok: false, error: c.guardian };
  return { ok: true, body: { source: loc.source, slug: loc.slug, lang: loc.lang, ref: ref.trim().toLowerCase(), date: form.date, adults, children, kind: "experiencia", ...(children > 0 ? { guardian: true } : {}), ...(form.optionId ? { optionId: form.optionId } : {}), ...(form.addonIds?.length ? { addonIds: form.addonIds } : {}) } };
}

/** Respuesta de la ruta → aviso. Los errores del servidor vienen en español: en inglés se da uno genérico. */
// REQ-11163
export function addResultMessage(status: number, body: unknown, lang: Lang): { ok: boolean; text: string } {
  const c = addFormCopy(lang);
  if (status === 200) return { ok: true, text: c.added };
  if (status === 404 && body === null) return { ok: false, text: c.off };
  const err = body && typeof body === "object" ? (body as { error?: unknown }).error : undefined;
  if (lang === "es" && typeof err === "string" && err.trim()) return { ok: false, text: err };
  return { ok: false, text: c.failed };
}

import { isProviderCurrencyText } from "@/trips/lib/money";
/**
 * REQ-10910 · Barra fija de precio y reserva en celular para la ficha única de viajes (decisión 25 del plan; anexo 3
 * punto 10 del PO, 26-11-2026: «hoy no existe; solo es fijo el menú»). Bloquea el "true" de `FICHA_UNICA_TRIP_ENABLED`.
 * Puro: recibe la vista del panel ya armada y devuelve lo que pinta la barra: el precio «desde» del proveedor (con su
 * ruta de precio local, REQ-10874) y el botón que lleva al panel (ancla `#reserva`); sin precio, solo el botón.
 * Sin neto ni margen: el precio es el público que ya trae el panel. La barra no sale sin control de reserva.
 */
import { LO_QUIERO } from "./lo-quiero";
import type { FichaLang } from "./model";
import type { PanelView } from "./panel-view";

export interface MobileBarView {
  /** Precio del proveedor, igual para todos (null = sin precio: solo el botón). */
  priceText: string | null;
  /** REQ-12351: «Desde» cuando el precio es el más bajo. */
  desde?: string | null;
  /** REQ-10874: ruta para pedir el precio en la moneda del visitante; null = no se pide. */
  localUrl: string | null;
  /** PO 16 dic 2026: nota chica del precio (moneda del proveedor). */
  note?: string | null;
  /** Texto del botón según el control del panel. */
  cta: string;
  /** Ancla del panel en la misma página (el panel va debajo del contenido en celular). */
  href: string;
}

export const MOBILE_BAR_ANCHOR = "reserva";

/** Sin compra en línea, el botón dice quién atiende; con ella, REQ-11788: «Lo quiero». */
const ASESOR: Record<FichaLang, string> = {
  es: "Apartar con un asesor", en: "Book with an advisor", pt: "Reservar com um consultor",
  fr: "Réserver avec un conseiller", de: "Mit Berater buchen", it: "Prenota con un consulente",
};
const EN_LINEA = ["request-form", "purchase-box", "calendar"];

/** REQ-11458: en la barra solo «Equivale a €84 EUR»; «Precio final en pesos» ya está en el panel y cortaba la línea. */
// REQ-11458
export function notaBarra(note: string | null): string | null {
  if (!note) return null;
  const [primera] = note.split(" · ");
  // REQ-11458 (17 dic): fuera de México con la misma moneda, la primera parte es «$98 USD + 3 % de tipo de cambio».
  return isProviderCurrencyText(primera) || / \+ \d+(?:\.\d+)? %/.test(primera) ? primera : note;
}

// REQ-10910
export function mobileBarView(panel: PanelView, lang: FichaLang): MobileBarView | null {
  const control = panel.plan.control;
  const textos = EN_LINEA.includes(control) ? LO_QUIERO : control === "advisor" ? ASESOR : null; // REQ-11788
  const cta = textos && (textos[lang] ?? textos.es);
  if (!cta) return null;
  return {
    priceText: panel.price?.text?.trim() || null,
    desde: panel.price?.desde ?? null, // REQ-12351
    localUrl: panel.price?.localUrl ?? null,
    note: notaBarra(panel.price?.note ?? null), // PO 16 dic 2026; REQ-11458: corta para que no se corte
    cta,
    href: `#${MOBILE_BAR_ANCHOR}`,
  };
}

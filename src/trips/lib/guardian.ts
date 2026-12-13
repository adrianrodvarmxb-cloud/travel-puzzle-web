/**
 * REQ-11410 (cita REQ-10646, ola 8) · Confirmación del padre, madre o tutor cuando la reserva lleva un menor.
 * Decisión del PO (13-12-2026, tarjeta): se usa el texto de los referentes; el abogado lo revisa después.
 * - La reserva «lleva un menor» si declara al menos un niño o un bebé (cualquier proveedor). La tarifa sigue la regla
 *   del proveedor (REQ-11166: sin regla de menor, paga como adulto); la casilla no depende de la tarifa.
 * - Se pide en /reservar, en la solicitud de la ficha, en Big Bus, en Arma tu viaje y en Mila; se guarda con la reserva
 *   el texto exacto que vio el cliente, el idioma, el canal y la hora.
 * Puro: sin reloj propio (la hora entra por parámetro) y sin zod, para no cargarlo en los formularios de la ficha (REQ-11396).
 */

export type GuardianLang = "es" | "en" | "pt" | "fr" | "de" | "it";
export type GuardianChannel = "reservar" | "solicitud" | "bigbus" | "arma-tu-viaje" | "mila";

// REQ-11410
export const GUARDIAN_TEXT: Record<GuardianLang, string> = {
  es: "Confirmo que soy padre, madre o tutor del menor, o que tengo su autorización, y que lo acompañará un adulto.",
  en: "I confirm that I am the parent or legal guardian of the minor, or that I have their authorization, and that an adult will accompany them.",
  pt: "Confirmo que sou pai, mãe ou tutor do menor, ou que tenho a sua autorização, e que um adulto o acompanhará.",
  fr: "Je confirme être le père, la mère ou le tuteur du mineur, ou avoir son autorisation, et qu'un adulte l'accompagnera.",
  de: "Ich bestätige, dass ich Elternteil oder Vormund des Minderjährigen bin oder dessen Erlaubnis habe und dass ein Erwachsener ihn begleitet.",
  it: "Confermo di essere il padre, la madre o il tutore del minore, o di avere la sua autorizzazione, e che un adulto lo accompagnerà.",
};

/** Aviso cuando falta la casilla. */
// REQ-11410
export const GUARDIAN_MISSING: Record<GuardianLang, string> = {
  es: "Como viaja un menor, marca la confirmación del padre, madre o tutor.",
  en: "Since a minor is travelling, tick the parent or guardian confirmation.",
  pt: "Como viaja um menor, marque a confirmação do pai, mãe ou tutor.",
  fr: "Un mineur voyage : cochez la confirmation du parent ou du tuteur.",
  de: "Da ein Minderjähriger reist, bestätigen Sie bitte die Erklärung der Eltern oder des Vormunds.",
  it: "Poiché viaggia un minore, spunta la conferma del genitore o del tutore.",
};

const pick = <T>(m: Record<GuardianLang, T>, lang: string): T => (m as Record<string, T>)[lang] ?? m.es;

// REQ-11410
export const guardianText = (lang: string): string => pick(GUARDIAN_TEXT, lang);
// REQ-11410
export const guardianMissingText = (lang: string): string => pick(GUARDIAN_MISSING, lang);

/** ¿La reserva declara algún menor (niño o bebé)? */
// REQ-11410
export function carriesMinor(p: { children?: number | null; infants?: number | null }): boolean {
  return (p.children ?? 0) > 0 || (p.infants ?? 0) > 0;
}

/** Valor de la casilla del formulario (`tutor`). */
// REQ-11410
export function guardianChecked(v: string | string[] | boolean | null | undefined): boolean {
  if (typeof v === "boolean") return v;
  const s = (Array.isArray(v) ? v[0] : v)?.trim().toLowerCase();
  return s === "on" || s === "1" || s === "true" || s === "si" || s === "sí";
}

const LANGS: readonly GuardianLang[] = ["es", "en", "pt", "fr", "de", "it"];
const CHANNELS: readonly GuardianChannel[] = ["reservar", "solicitud", "bigbus", "arma-tu-viaje", "mila"];

export interface GuardianRecord { v: 1; confirmed: true; at: string; lang: GuardianLang; channel: GuardianChannel; text: string }

/** Lo que se guarda con la reserva; null si no lleva menor o si no se confirmó. */
// REQ-11410
export function guardianRecord(p: { children?: number | null; infants?: number | null }, i: { confirmed: boolean; lang: string; channel: GuardianChannel; at: Date }): GuardianRecord | null {
  if (!carriesMinor(p) || !i.confirmed) return null;
  const lang = LANGS.includes(i.lang as GuardianLang) ? (i.lang as GuardianLang) : "es";
  return { v: 1, confirmed: true, at: i.at.toISOString(), lang, channel: i.channel, text: GUARDIAN_TEXT[lang] };
}

/** Lee lo guardado (columna JSON o línea del carrito); lo que no cuadra se descarta. */
// REQ-11410
export function parseGuardianRecord(raw: unknown): GuardianRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const ok = r.v === 1 && r.confirmed === true
    && typeof r.at === "string" && !Number.isNaN(Date.parse(r.at))
    && LANGS.includes(r.lang as GuardianLang) && CHANNELS.includes(r.channel as GuardianChannel)
    && typeof r.text === "string" && r.text.length >= 20 && r.text.length <= 400;
  return ok ? { v: 1, confirmed: true, at: r.at as string, lang: r.lang as GuardianLang, channel: r.channel as GuardianChannel, text: r.text as string } : null;
}

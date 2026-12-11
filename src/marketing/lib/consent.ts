/**
 * REQ-11202 · REQ-11203 · REQ-11204: consentimiento de recomendaciones y baja en un clic (decisión del PO del 10-12-2026,
 * «Sí, con consentimiento y baja»; dictamen legal del sitio L2/L7: consentimiento separado, casilla sin marcar, registro
 * de fecha, versión y método). Puro: sin base, sin red, sin reloj.
 *
 * Como los referentes (GetYourGuide, Viator, Civitatis): casilla opcional al reservar, enlace de baja en cada correo
 * con recomendaciones y cabeceras List-Unsubscribe / List-Unsubscribe-Post (RFC 8058) para la baja desde el buzón.
 */

/** Versión del texto que acepta el cliente (se guarda con el consentimiento). Cambiar el texto = nueva versión. */
export const CONSENT_VERSION = "2026-12-11";
/** Método con que se dio el consentimiento (se guarda con él). */
export const CONSENT_METHOD_BOOKING = "casilla-reserva";

/** Texto de la casilla (sin nombrar a ningún proveedor). Es la base de REQ-084 con la baja en un clic. */
export const CONSENT_COPY = {
  es: {
    label: "Quiero recibir por correo recomendaciones de experiencias y promociones de Travel Puzzle.",
    hint: "Es opcional y no afecta tu reserva. Puedes darte de baja en un clic desde cualquier correo.",
  },
  en: {
    label: "I want to receive experience recommendations and promotions from Travel Puzzle by email.",
    hint: "It's optional and doesn't affect your booking. You can unsubscribe in one click from any email.",
  },
} as const;

/** Campo que viaja en el cuerpo de la reserva: solo con la bandera encendida (la casilla no existe si está apagada). */
// REQ-11202
export function consentField(enabled: boolean, checked: boolean): { marketingConsent?: boolean } {
  return enabled ? { marketingConsent: checked === true } : {};
}

/** Solo hay consentimiento con la casilla en `true` exacto y la bandera encendida. */
// REQ-11202
export function consentToRecord(raw: unknown, enabled: boolean): boolean {
  return enabled && raw === true;
}

export interface MarketingPref {
  consentAt: string | null;
  optOutAt: string | null;
}

export type EmailKind = "confirmation" | "reminder48" | "dayOf" | "modified" | "canceled" | "rejected" | "expired" | "review";

/**
 * ¿Puede «Más planes» llevar experiencias de FREETOUR en este correo? Solo el de después del tour (decisión del PO:
 * «los correos después del tour»), con la bandera, con consentimiento vigente y fuera de la lista «No publicidad»
 * (REQ-267). `noPublicidad` undefined = no hay lista que consultar: manda el consentimiento guardado y su baja, porque el PO
 * no exige esa lista (REQ-267, 6-11-2026); si la lista existe y el correo está en ella, no.
 */
// REQ-11204
export function freetourPostTourAllowed(o: { flag: boolean; kind: EmailKind; pref: MarketingPref | null; noPublicidad: boolean | undefined }): boolean {
  return o.flag && o.kind === "review" && !!o.pref?.consentAt && !o.pref.optOutAt && o.noPublicidad !== true;
}

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

// REQ-11203
export function isUnsubscribeToken(t: unknown): t is string {
  return typeof t === "string" && TOKEN.test(t);
}

/** Enlace visible del correo y cabeceras de baja en un clic (RFC 8058). */
// REQ-11203
export function unsubscribeLinks(siteUrl: string, token: string): { url: string; headers: Record<string, string> } {
  const site = siteUrl.replace(/\/+$/, "");
  return {
    url: `${site}/baja/${token}`,
    headers: { "List-Unsubscribe": `<${site}/api/baja/${token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/** Token de baja: 32 bytes aleatorios en base64url (43 caracteres). El generador se inyecta. */
// REQ-11203
export function newUnsubscribeToken(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const b = random(32);
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

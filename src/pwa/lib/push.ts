/** REQ-12520: avisos push sin cuerpo (VAPID, RFC 8292): el service worker pide el texto. Puro (solo Web Crypto). */
export type TipoAviso = "recordatorio" | "cambio";

const b64 = (b: ArrayBuffer | Uint8Array | string) => btoa(String.fromCharCode(...new Uint8Array(typeof b === "string" ? new TextEncoder().encode(b) : b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// Solo los servicios de aviso de los navegadores: el servidor pide esta dirección, así que no puede ser cualquiera.
const SERVICIOS = /(^fcm\.googleapis\.com|\.push\.services\.mozilla\.com|\.push\.apple\.com|\.notify\.windows\.com)$/;
export function endpointValido(e: unknown): e is string {
  if (typeof e !== "string" || e.length > 1000) return false;
  try {
    const u = new URL(e);
    return u.protocol === "https:" && SERVICIOS.test(u.hostname);
  } catch {
    return false;
  }
}

export interface LlaveVapid { jwk: JsonWebKey; publica: string }

/** La llave privada (JWK P-256) es el único secreto; la pública sale de ella. */
export function llaveVapid(secreto: string | undefined): LlaveVapid | null {
  try {
    const jwk = JSON.parse(secreto ?? "") as JsonWebKey;
    if (!jwk.d || !jwk.x || !jwk.y) return null;
    return { jwk, publica: b64(new Uint8Array([4, ...bytes(jwk.x), ...bytes(jwk.y)])) };
  } catch {
    return null;
  }
}

export async function cabeceraVapid(llave: LlaveVapid, endpoint: string, ahora: number): Promise<string> {
  const datos = `${b64(JSON.stringify({ typ: "JWT", alg: "ES256" }))}.${b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(ahora / 1000) + 43200, sub: "mailto:info@travelpuzzle.com.mx" }))}`;
  const key = await crypto.subtle.importKey("jwk", llave.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(datos));
  return `vapid t=${datos}.${b64(firma)}, k=${llave.publica}`;
}

const TEXTOS = {
  es: { recordatorio: "Tienes un recordatorio de tu viaje. Toca para verlo.", cambio: "Hay una novedad en tu reserva. Toca para verla y revisa tu correo." },
  en: { recordatorio: "You have a reminder for your trip. Tap to see it.", cambio: "There is an update on your booking. Tap to see it and check your email." },
  pt: { recordatorio: "Você tem um lembrete da sua viagem. Toque para ver.", cambio: "Há uma novidade na sua reserva. Toque para ver e confira seu e-mail." },
  fr: { recordatorio: "Vous avez un rappel pour votre voyage. Touchez pour le voir.", cambio: "Il y a du nouveau sur votre réservation. Touchez pour voir et consultez vos e-mails." },
  it: { recordatorio: "Hai un promemoria per il tuo viaggio. Tocca per vederlo.", cambio: "C’è una novità sulla tua prenotazione. Tocca per vederla e controlla la tua email." },
  de: { recordatorio: "Du hast eine Erinnerung zu deiner Reise. Zum Ansehen tippen.", cambio: "Es gibt Neuigkeiten zu deiner Buchung. Tippe zum Ansehen und prüfe deine E-Mails." },
};
export const textoAviso = (lang: string, tipo: TipoAviso) => TEXTOS[(lang in TEXTOS ? lang : "es") as keyof typeof TEXTOS][tipo];

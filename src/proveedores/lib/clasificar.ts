// Puro · REQ-1565: una respuesta automática o un rebote no cuentan como respuesta del proveedor.
export type TipoEntrante = "persona" | "automatica" | "rebote";

const AUTO_ASUNTO = /(fuera de (la )?oficina|respuesta autom[aá]tica|auto(matic)?[- ]?reply|out of (the )?office|autoreply|vacaciones|on vacation|acuse de recibo|we (have )?received your (e-?mail|message))/i;
const REBOTE_DE = /^(mailer-daemon|postmaster|mail-?delivery)/i;
const REBOTE_ASUNTO = /(undeliver|delivery status notification|returned mail|mail delivery (failed|subsystem)|no se pudo entregar|failure notice)/i;
// REQ-11746: el servidor avisa que va a reintentar (tope por hora, buzón ocupado); la dirección sigue siendo válida.
const RETRASO_ASUNTO = /\b(deferred|delayed|delay)\b/i;

// REQ-1565: decide si un correo lo escribió una persona.
export function tipoEntrante(c: { de: string; asunto: string; encabezados?: Record<string, string> }): TipoEntrante {
  const h = Object.fromEntries(Object.entries(c.encabezados ?? {}).map(([k, v]) => [k.toLowerCase(), String(v).toLowerCase()]));
  const esAviso = REBOTE_DE.test(c.de) || REBOTE_ASUNTO.test(c.asunto) || (h["content-type"] ?? "").includes("delivery-status");
  if (esAviso) return RETRASO_ASUNTO.test(c.asunto) ? "automatica" : "rebote";
  if ((h["auto-submitted"] && h["auto-submitted"] !== "no") || "x-autoreply" in h || "x-autorespond" in h
    || ["auto_reply", "bulk", "junk"].includes(h["precedence"] ?? "") || AUTO_ASUNTO.test(c.asunto)) return "automatica";
  return "persona";
}

// REQ-1565: las direcciones que rebotaron, sacadas del texto del aviso (las que estén en la lista de destinos conocidos).
export function direccionesRebotadas(texto: string, conocidas: string[]): string[] {
  const t = texto.toLowerCase();
  return conocidas.map((x) => x.toLowerCase()).filter((x) => t.includes(x));
}

// REQ-11022: el servidor que recibió el correo marcó SPF, DKIM o DMARC como fallidos (sin encabezado no se juzga).
export function autenticacionFallida(encabezados?: Record<string, string>): boolean {
  const ar = Object.entries(encabezados ?? {}).filter(([k]) => k.toLowerCase() === "authentication-results").map(([, v]) => String(v).toLowerCase()).join(";");
  return /\b(spf=(soft)?fail|dkim=fail|dmarc=fail)\b/.test(ar);
}

// REQ-11022: Message-ID al que responde el correo, si lo trae.
export function respondeA(encabezados?: Record<string, string>): string | null {
  const v = Object.entries(encabezados ?? {}).find(([k]) => k.toLowerCase() === "in-reply-to")?.[1];
  return v ? String(v).trim() : null;
}

// REQ-12255 (guía de Cloudflare Email Workers): solo vale la primera «Authentication-Results» y solo si la firma mx.cloudflare.net;
// las de abajo las pudo escribir el remitente.
export function encabezadosDe(hs: Record<string, string>[] = []): Record<string, string> {
  const esAuth = (h: Record<string, string>) => h.key.toLowerCase() === "authentication-results";
  const primera = hs.find(esAuth);
  const out: Record<string, string> = {};
  for (const h of hs) if (!esAuth(h) || (h === primera && /^\s*mx\.cloudflare\.net\s*;/i.test(h.value))) out[h.key] = h.value;
  return out;
}

// REQ-12255: el dominio del remitente confirmado por DKIM o DMARC; escribir un From no basta.
export function autenticadoComo(de: string, encabezados?: Record<string, string>): boolean {
  const dominio = de.toLowerCase().split("@")[1]?.replace(/\./g, "\\.");
  if (!dominio || autenticacionFallida(encabezados)) return false;
  const ar = Object.entries(encabezados ?? {}).filter(([k]) => k.toLowerCase() === "authentication-results").map(([, v]) => String(v).toLowerCase()).join(";");
  return new RegExp(`\\b(dmarc=pass\\b[^;]*header\\.from=|dkim=pass\\b[^;]*header\\.(d=|i=[^;@\\s]*@))${dominio}(?![\\w.-])`).test(ar);
}

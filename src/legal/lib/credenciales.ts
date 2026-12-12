/**
 * REQ-11242 · REQ-11243 (PO, 11-12-2026: «publica el contrato como las agencias MX […] y el RNT visible en todos los
 * lugares que den certeza al cliente según los referentes»; dictamen del 19-11-2026, punto 13, REQ-10797).
 * Credenciales de la agencia (RNT y contrato de adhesión registrado ante Profeco), leídas del primer párrafo vigente de
 * /terminos (fuente única: si el texto cambia, cambian aquí). Puro: sin I/O, sin banderas y sin reloj.
 */
import { TERMINOS } from "./terminos";

/** Página propia del contrato (como las agencias MX que lo publican en su sitio con el PDF). */
export const CONTRATO_PROFECO_PATH = "/contrato-de-adhesion";
/** PDF original que notificó Profeco (oficio de aprobación + modelo de contrato + anexo; expediente PFC.B.E.7/006754-2023). */
export const CONTRATO_PROFECO_PDF = "/legal/contrato-adhesion-profeco-6635-2023.pdf";

export interface Credenciales { rnt: string | null; profeco: string | null; profecoFecha: string | null }

// REQ-11243
export function credenciales(terms: string = TERMINOS): Credenciales {
  return {
    rnt: /Registro Nacional de Turismo No\. ([0-9A-Za-z]+)/.exec(terms)?.[1] ?? null,
    profeco: /Procuraduría Federal del Consumidor con el No\. ([\d-]+)/.exec(terms)?.[1] ?? null,
    profecoFecha: /Procuraduría Federal del Consumidor con el No\. [\d-]+, de fecha ([^.]+)\./.exec(terms)?.[1] ?? null,
  };
}

const COPY = {
  es: { rnt: "RNT", contrato: "Contrato de adhesión Profeco No.", pdf: "Descargar el contrato (PDF)", verContrato: "Ver contrato" },
  en: { rnt: "RNT", contrato: "Consumer contract registered with Profeco No.", pdf: "Download the contract (PDF, Spanish)", verContrato: "See contract" },
};

export interface CredencialesView {
  rnt: string | null;
  contrato: { label: string; href: string } | null;
  pdf: { label: string; href: string } | null;
}

/** Vista corta para el pie, la ficha, la reserva y los correos: «RNT … · Contrato de adhesión Profeco No. …». */
// REQ-11243 REQ-11242
export function credencialesView(lang: string, c: Credenciales = credenciales()): CredencialesView {
  const t = lang === "es" ? COPY.es : COPY.en;
  return {
    rnt: c.rnt ? `${t.rnt} ${c.rnt}` : null,
    contrato: c.profeco ? { label: `${t.contrato} ${c.profeco}`, href: CONTRATO_PROFECO_PATH } : null,
    pdf: c.profeco ? { label: t.pdf, href: CONTRATO_PROFECO_PDF } : null,
  };
}

/** Texto plano de una línea (correos). Vacío si no hay ningún dato. */
// REQ-11243
export function credencialesTexto(lang: string, c: Credenciales = credenciales()): string {
  const v = credencialesView(lang, c);
  return [v.rnt, v.contrato?.label].filter(Boolean).join(" · ");
}

/**
 * Texto de la página /contrato-de-adhesion (mismo marcado que /terminos). Solo datos que constan en el oficio de Profeco
 * y en /terminos; no agrega cláusulas: el contrato vinculante es el PDF.
 */
// REQ-11242
export function contratoProfecoMarkup(c: Credenciales = credenciales()): string {
  if (!c.profeco) return "";
  const fecha = c.profecoFecha ? `, de fecha ${c.profecoFecha}` : "";
  return [
    `CLAUDIA LETICIA RODRÍGUEZ LAVEAGA, con nombre comercial TRAVEL PUZZLE, tiene registrado ante la Procuraduría Federal del Consumidor (Profeco) el Contrato de adhesión de Mediación para la Prestación de Servicios Turísticos con el No. ${c.profeco}${fecha} (expediente PFC.B.E.7/006754-2023).`,
    "## A qué servicios aplica",
    "Rige los circuitos y paquetes de viaje de agencia, junto con sus anexos de itinerario y cotización, como indica el inciso (c) de «Prestadores de servicios» de los Términos y condiciones. Los demás servicios del sitio se rigen por las condiciones de su prestador, que ves en la ficha antes de pagar.",
    "## Documento",
    "El PDF contiene el oficio de aprobación y registro de Profeco, el modelo de contrato registrado y su anexo. El modelo registrado también puede consultarse en Profeco.",
    ...(c.rnt ? ["## Registro Nacional de Turismo", `Travel Puzzle está inscrita en el Registro Nacional de Turismo con el No. ${c.rnt}.`] : []),
  ].join("\n");
}

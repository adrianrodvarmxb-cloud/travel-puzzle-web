/**
 * REQ-11242 · REQ-11243 (PO, 11-12-2026: «publica el contrato como las agencias MX […] y el RNT visible en todos los
 * lugares que den certeza al cliente según los referentes»; dictamen del 19-11-2026, punto 13, REQ-10797).
 * Credenciales de la agencia (RNT y contrato de adhesión registrado ante Profeco), leídas del primer párrafo vigente de
 * /terminos (fuente única: si el texto cambia, cambian aquí). Puro: sin I/O, sin banderas y sin reloj.
 */
import { TERMINOS } from "./terminos";

// REQ-11308: rutas, tipos, vista y texto corto viven en credenciales-vista.ts (sin TERMINOS, para el navegador);
// aquí se reexportan para que el servidor y las pruebas sigan importando de este archivo como antes.
import { type Credenciales } from "./credenciales-vista";
export { CONTRATO_PROFECO_PATH, CONTRATO_PROFECO_PDF, CREDENCIALES_VIGENTES, credencialesView, credencialesTexto } from "./credenciales-vista";
export type { Credenciales, CredencialesView } from "./credenciales-vista";

// REQ-11243
export function credenciales(terms: string = TERMINOS): Credenciales {
  return {
    rnt: /Registro Nacional de Turismo No\. ([0-9A-Za-z]+)/.exec(terms)?.[1] ?? null,
    profeco: /Procuraduría Federal del Consumidor con el No\. ([\d-]+)/.exec(terms)?.[1] ?? null,
    profecoFecha: /Procuraduría Federal del Consumidor con el No\. [\d-]+, de fecha ([^.]+)\./.exec(terms)?.[1] ?? null,
  };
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

/**
 * REQ-11308 (sirve a REQ-1560): vista de las credenciales de la agencia SIN el texto de /terminos.
 * Antes el pie del sitio (componente de cliente) importaba credenciales.ts, que importa los 39 KB de TERMINOS para
 * extraer tres datos con una expresión regular: el navegador descargaba y evaluaba todo el texto legal en cada página.
 * Aquí quedan los datos ya extraídos; `credenciales.ts` sigue siendo la fuente (lee /terminos) y su prueba
 * (`src/perf/lcp-movil.test.ts`) falla si el texto cambia y estos datos no. Puro: sin I/O, sin banderas y sin reloj.
 */

/** Página propia del contrato (como las agencias MX que lo publican en su sitio con el PDF). */
export const CONTRATO_PROFECO_PATH = "/contrato-de-adhesion";
/** PDF original que notificó Profeco (oficio de aprobación + modelo de contrato + anexo; expediente PFC.B.E.7/006754-2023). */
export const CONTRATO_PROFECO_PDF = "/legal/contrato-adhesion-profeco-6635-2023.pdf";

export interface Credenciales { rnt: string | null; profeco: string | null; profecoFecha: string | null }

/** REQ-11308: lo que hoy se lee del primer párrafo vigente de /terminos (`credenciales()` en credenciales.ts). */
export const CREDENCIALES_VIGENTES: Credenciales = { rnt: "0410005dffc63", profeco: "6635-2023", profecoFecha: "14 de julio de 2023" };

const COPY = {
  es: { rnt: "RNT", contrato: "Contrato de adhesión Profeco No.", pdf: "Descargar el contrato (PDF)", verContrato: "Ver contrato" },
  en: { rnt: "RNT", contrato: "Consumer contract registered with Profeco No.", pdf: "Download the contract (PDF, Spanish)", verContrato: "See contract" },
  // REQ-11427 REQ-11527: etiquetas en cada idioma (el contrato sigue en español: lo dice el enlace del PDF).
  pt: { rnt: "RNT", contrato: "Contrato de adesão registrado na Profeco nº", pdf: "Baixar o contrato (PDF, em espanhol)", verContrato: "Ver contrato" },
  fr: { rnt: "RNT", contrato: "Contrat d'adhésion enregistré auprès de la Profeco n°", pdf: "Télécharger le contrat (PDF, en espagnol)", verContrato: "Voir le contrat" },
  de: { rnt: "RNT", contrato: "Bei der Profeco registrierter Verbrauchervertrag Nr.", pdf: "Vertrag herunterladen (PDF, Spanisch)", verContrato: "Vertrag ansehen" },
  it: { rnt: "RNT", contrato: "Contratto di adesione registrato presso la Profeco n.", pdf: "Scarica il contratto (PDF, in spagnolo)", verContrato: "Vedi il contratto" },
};

export interface CredencialesView {
  rnt: string | null;
  contrato: { label: string; href: string } | null;
  pdf: { label: string; href: string } | null;
}

/** Vista corta para el pie, la ficha, la reserva y los correos: «RNT … · Contrato de adhesión Profeco No. …». */
// REQ-11243 REQ-11242 REQ-11308
export function credencialesView(lang: string, c: Credenciales = CREDENCIALES_VIGENTES): CredencialesView {
  const t = COPY[lang as keyof typeof COPY] ?? COPY.en; // REQ-11427 REQ-11527
  return {
    rnt: c.rnt ? `${t.rnt} ${c.rnt}` : null,
    contrato: c.profeco ? { label: `${t.contrato} ${c.profeco}`, href: CONTRATO_PROFECO_PATH } : null,
    pdf: c.profeco ? { label: t.pdf, href: CONTRATO_PROFECO_PDF } : null,
  };
}

/** Texto plano de una línea (correos). Vacío si no hay ningún dato. */
// REQ-11243 REQ-11308
export function credencialesTexto(lang: string, c: Credenciales = CREDENCIALES_VIGENTES): string {
  const v = credencialesView(lang, c);
  return [v.rnt, v.contrato?.label].filter(Boolean).join(" · ");
}

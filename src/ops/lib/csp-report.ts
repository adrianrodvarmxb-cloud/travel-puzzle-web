/**
 * REQ-11108 (reemplaza REQ-11093): resumen de un reporte de CSP para el log del Worker. Acepta el formato clásico
 * (`application/csp-report`) y la Reporting API (`application/reports+json`). Nunca copia query ni tokens del documento.
 */
export const CSP_REPORT_MAX_BYTES = 8_192;
export interface ResumenCsp { documento: string; directiva: string; bloqueado: string }

// REQ-12267: sin saltos de línea ni controles en el registro.
const corta = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").slice(0, n);
// Solo la ruta, y los segmentos largos (tokens de /reserva, /mi-cuenta…) enmascarados.
const ruta = (u: unknown) => {
  try { return new URL(String(u)).pathname.split("/").map((x) => (x.length >= 16 ? ":id" : x)).join("/").slice(0, 120); }
  catch { return ""; }
};

// REQ-11108
export function resumenCsp(body: string): ResumenCsp | null {
  if (body.length > CSP_REPORT_MAX_BYTES) return null;
  let j: unknown;
  try { j = JSON.parse(body); } catch { return null; }
  const r = (Array.isArray(j) ? (j[0] as { body?: Record<string, unknown> })?.body : (j as Record<string, unknown>)?.["csp-report"]) as Record<string, unknown> | undefined;
  if (!r || typeof r !== "object") return null;
  const directiva = corta(r["effectiveDirective"] ?? r["violated-directive"] ?? r["effective-directive"], 80);
  if (!directiva) return null;
  return { documento: ruta(r["documentURL"] ?? r["document-uri"]), directiva, bloqueado: corta(r["blockedURL"] ?? r["blocked-uri"], 200) };
}

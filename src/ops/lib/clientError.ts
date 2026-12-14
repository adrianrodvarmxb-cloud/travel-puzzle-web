/**
 * REQ-221 (INC-001, acción correctiva) — errores del navegador a los logs del Worker.
 * Lógica pura: validación del reporte (zod), armado del cuerpo y respuesta del endpoint. El log se recibe por parámetro.
 */
import { z } from "zod";

export interface ClientErrorReport {
  message: string;
  stack: string;
  path: string;
  /** window | promise | section:<nombre> | page | global | unknown */
  source: string;
  /** digest de Next (sirve para cruzar con el log del servidor) */
  digest: string;
}

/** Tope del cuerpo: un reporte real cabe de sobra; más grande es basura o abuso. */
export const CLIENT_ERROR_MAX_BYTES = 16_000;

const cut = (n: number) => z.string().transform((s) => s.slice(0, n));

/** Parámetros de enlaces firmados que no deben quedar en el log (entrada a la cuenta, contraseña, moderación). */
const PARAMS_SECRETOS = new Set(["sig", "token", "email", "exp", "key"]);

/**
 * REQ-11294: la ruta va al log del Worker sin tokens: un segmento con forma de token (el de /reserva/…, /baja/…) queda
 * como «:id» y los parámetros de enlaces firmados como «:x». Los slugs (minúsculas con guiones) se conservan.
 */
/** Segmento largo con mayúsculas o «_» (base64url) o sin guiones (hex): forma de token, no de slug. */
const pareceToken = (x: string) => x.length >= 20 && (/[A-Z_]/.test(x) || !x.includes("-"));

// REQ-11294
export function sinTokens(path: string): string {
  const q = path.indexOf("?");
  const ruta = (q < 0 ? path : path.slice(0, q)).split("/").map((x) => (pareceToken(x) ? ":id" : x)).join("/");
  if (q < 0) return ruta;
  const params = path.slice(q + 1).split("&").map((par) => {
    const k = par.split("=")[0];
    return PARAMS_SECRETOS.has(decodeURIComponentSeguro(k).toLowerCase()) ? `${k}=:x` : par;
  });
  return `${ruta}?${params.join("&")}`;
}

const decodeURIComponentSeguro = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

const schema = z.object({
  message: z.string().min(1).transform((s) => s.slice(0, 500)),
  stack: cut(4000).optional().default(""),
  // Solo rutas del sitio: empieza con "/" pero no con "//" (eso sería otro dominio).
  path: z.string().max(500).regex(/^\/(?!\/)/).transform(sinTokens).optional().default("/"), // REQ-11294
  source: cut(60).optional().default("unknown"),
  digest: cut(100).optional().default(""),
});

// REQ-221
export function parseClientError(input: unknown): ClientErrorReport | null {
  const r = schema.safeParse(input);
  return r.success ? r.data : null;
}

/** Atiende POST /api/client-error: valida y deja una línea JSON `client-error` en el log. Devuelve el status HTTP. */
// REQ-221
export function handleClientErrorReport(raw: string, userAgent: string | null, log: (line: string) => void): 204 | 400 | 413 {
  if (raw.length > CLIENT_ERROR_MAX_BYTES) return 413;
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {
    return 400;
  }
  const report = parseClientError(json);
  if (!report) return 400;
  log(JSON.stringify({ type: "client-error", ...report, ua: (userAgent ?? "").slice(0, 200) }));
  return 204;
}

/** REQ-221: el cuerpo del reporte vive en `clientErrorPayload.ts` (sin zod, REQ-10865); se re-exporta aquí. */
export { clientErrorPayload } from "./clientErrorPayload";

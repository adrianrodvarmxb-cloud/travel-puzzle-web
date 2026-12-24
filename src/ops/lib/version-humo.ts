// REQ-12236: con las Preview URLs apagadas (fuga 23-12: servían datos reales a cualquiera), el humo previo del deploy
// pide la versión al 0 % con la cabecera de Cloudflare, y el del PR levanta el Worker en el runner.

export const CABECERA_VERSION = "x-tp-version";

// REQ-12236
export const cabeceraDeVersion = (id: string): Record<string, string> =>
  ({ "Cloudflare-Workers-Version-Overrides": `travel-puzzle-web="${id}"` });

/** REQ-12236: la versión con más tráfico según `wrangler deployments status --json`. */
export function versionActual(statusJson: string): string {
  const { versions } = JSON.parse(statusJson.slice(statusJson.indexOf("{"))) as { versions?: { version_id: string; percentage: number }[] };
  const top = [...(versions ?? [])].sort((a, b) => b.percentage - a.percentage)[0];
  if (!top?.version_id || !top.percentage) throw new Error("No se pudo leer la versión publicada");
  return top.version_id;
}

/** REQ-12236: marca la respuesta con la versión que la sirvió, para saber que el humo probó la nueva. */
export function conVersion(res: Response, id: string): Response {
  if (!id || res.status === 101) return res;
  const out = new Response(res.body, res);
  out.headers.set(CABECERA_VERSION, id);
  return out;
}

/**
 * REQ-12236: wrangler.jsonc para el humo del PR: sin dominios (wrangler dev usaría su host) y D1 y fotos reales.
 * REQ-11454: con la caché KV vacía cada humo rearmaba el catálogo desde D1 (13.8 M filas en dos horas el 23-12-2026). CACHE_KV_LECTURA es
 * la de producción y solo se lee (`lazyCacheKv`); lo que el PR guarda va a CACHE_KV, local.
 */
export function configCi(wrangler: string): string {
  const sinRutas = wrangler.replace(/^[ \t]*"routes":\s*\[[\s\S]*?\],[ \t]*\n/m, "");
  const remoto = sinRutas.replace(/("binding":\s*"(?:DB|TRIP_IMAGES)")/g, '$1, "remote": true')
    .replace(/(\{ "binding": "CACHE_KV", ("id": "\w+") \})/, '$1, { "binding": "CACHE_KV_LECTURA", $2, "remote": true }');
  if (sinRutas === wrangler || remoto.split('"remote": true').length !== 4) throw new Error("wrangler.jsonc cambió: revisar configCi (REQ-12236, REQ-11454)");
  return remoto;
}

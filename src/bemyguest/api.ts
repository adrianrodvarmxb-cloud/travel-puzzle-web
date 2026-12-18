/**
 * REQ-11564 (cita REQ-1337) · Cliente de la API v2 de BeMyGuest, primera etapa (autenticación, catálogo y precios).
 * Solo apunta al servidor de DEMOSTRACIÓN (api.demo.bemyguest.com.sg). La clave vive en el secreto
 * BEMYGUEST_API_KEY (la carga el PO cuando BeMyGuest dé una vigente); nunca en el repo.
 */
// shortcut: usa la clave larga en X-Authorization (soportada por la API). OAuth con refresh de un solo uso
// bloquea la clave si se reutiliza un refresh: se adopta cuando haya reservas concurrentes y un lugar para guardar el par.
export const BEMYGUEST_DEMO_BASE = "https://api.demo.bemyguest.com.sg";
export const BEMYGUEST_TIMEOUT_MS = 30_000;

export class BemyguestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "BemyguestError";
  }
}

// REQ-11564
export function createBemyguestApi({ apiKey, fetch: fetchImpl }: { apiKey: string; fetch: typeof fetch }) {
  if (!apiKey) throw new Error("Falta BEMYGUEST_API_KEY");
  async function get(path: string): Promise<unknown> {
    let res: Response;
    try {
      res = await fetchImpl(`${BEMYGUEST_DEMO_BASE}${path}`, {
        headers: { "X-Authorization": apiKey, Accept: "application/json" },
        signal: AbortSignal.timeout(BEMYGUEST_TIMEOUT_MS),
      });
    } catch (e) {
      throw new BemyguestError(`BeMyGuest sin respuesta: ${(e as Error).message}`, 0);
    }
    if (!res.ok) throw new BemyguestError(`BeMyGuest respondió ${res.status}`, res.status);
    return res.json();
  }
  const q = (o: Record<string, string | number>) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)])).toString();
  return {
    config: () => get("/v2/config"),
    productos: (pagina = 1, porPagina = 20) => get(`/v2/products?${q({ page: pagina, per_page: porPagina, language: "es" })}`),
    tiposDeProducto: (uuid: string) => get(`/v2/products/${encodeURIComponent(uuid)}/product-types`),
    calendario: (tipoUuid: string, desde: string, hasta: string) =>
      get(`/v2/product-types/${encodeURIComponent(tipoUuid)}/price-lists?${q({ date_start: desde, date_end: hasta })}`),
  };
}

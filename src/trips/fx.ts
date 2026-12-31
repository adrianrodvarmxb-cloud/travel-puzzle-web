/** Tipo de cambio FIX de Banxico (SIE API): USD SF43718, EUR SF46410, GBP SF46407 (REQ-12452). Una consulta al día (caché). */
import type { FxRates } from "./lib/money";
import { baseLocal } from "@/ops/lib/base-local";

const HOST = "https://www.banxico.org.mx";
const ruta = (series: string) => `/SieAPIRest/service/v1/series/${series}/datos/oportuno`;
const BASE_SERIES = "SF43718,SF46410";

export function parseBanxico(json: unknown): FxRates | null {
  const series = (json as { bmx?: { series?: { idSerie: string; titulo?: string; datos?: { fecha: string; dato: string }[] }[] } })?.bmx?.series ?? [];
  const get = (id: string) => series.find((s) => s.idSerie === id)?.datos?.[0];
  const usd = get("SF43718");
  const eur = get("SF46410");
  const u = Number(usd?.dato);
  const e = Number(eur?.dato);
  if (!usd || !eur || !Number.isFinite(u) || !Number.isFinite(e) || u <= 0 || e <= 0) return null;
  // REQ-12452: la serie de la libra solo se toma si Banxico la titula como libra; si no, se queda sin GBP.
  const gbp = series.find((s) => s.idSerie === "SF46407");
  const g = /libra|sterling/i.test(gbp?.titulo ?? "") ? Number(gbp?.datos?.[0]?.dato) : NaN;
  return { USD: u, EUR: e, ...(Number.isFinite(g) && g > 0 ? { GBP: g } : {}), date: usd.fecha };
}

interface Deps {
  token: string;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  cache: { get(): Promise<FxRates | null>; put(r: FxRates): Promise<unknown> };
  /** REQ-11652: simulador del staging de carga (solo http a 127.0.0.1/localhost; otra base se ignora). Producción no la define. */
  base?: string;
}

// REQ-11652
export async function getFxRates(d: Deps): Promise<FxRates | null> {
  const cached = await d.cache.get().catch(() => null);
  if (cached) return cached;
  if (!d.token) return null;
  try {
    const pide = (series: string) => d.fetch(`${baseLocal(d.base, HOST)}${ruta(series)}`, { headers: { "Bmx-Token": d.token, Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
    let res = await pide(`${BASE_SERIES},SF46407`);
    if (!res.ok) res = await pide(BASE_SERIES); // REQ-12452: si Banxico rechaza la libra, USD y EUR no se caen
    if (!res.ok) return null;
    const rates = parseBanxico(await res.json());
    if (rates) await d.cache.put(rates).catch(() => {});
    return rates;
  } catch {
    return null;
  }
}

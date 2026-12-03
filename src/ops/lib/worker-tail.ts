/**
 * REQ-10956 (INC-030): resumen puro del registro en vivo del Worker (`wrangler tail --format json`, un evento JSON por
 * línea). Se queda solo con lo que sirve para explicar un 5xx de `/en`: peticiones con respuesta 5xx, invocaciones que
 * acabaron en excepción y los avisos de la caché de páginas («[cache] …», `src/perf/worker-cache.ts`). Una línea que
 * no sea JSON (avisos del propio wrangler) se conserva tal cual. Sin I/O: el script `worker-tail-resumen.ts` lee el
 * archivo y escribe el resumen.
 */
interface TailLog { level?: string; message?: unknown[]; timestamp?: number }
interface TailException { name?: string; message?: string }
interface TailEvent {
  outcome?: string;
  eventTimestamp?: number;
  logs?: TailLog[];
  exceptions?: TailException[];
  event?: { request?: { url?: string; method?: string; headers?: Record<string, string> }; response?: { status?: number } | null };
}

const CACHE_TAG = "[cache]";

function when(ts: number | undefined): string {
  return typeof ts === "number" && Number.isFinite(ts) ? new Date(ts).toISOString().replace(/\.\d{3}Z$/, "Z") : "(sin hora)";
}

function pathOf(url: string | undefined): string {
  if (!url) return "(sin url)";
  try { const u = new URL(url); return `${u.pathname}${u.search}`; } catch { return url; }
}

function cacheLogs(logs: TailLog[] | undefined): string[] {
  return (logs ?? [])
    .map((l) => (l.message ?? []).map((m) => (typeof m === "string" ? m : JSON.stringify(m))).join(" "))
    .filter((m) => m.includes(CACHE_TAG));
}

export function tailHighlights(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    let ev: TailEvent;
    try { ev = JSON.parse(line) as TailEvent; } catch { out.push(line); continue; }
    const req = ev.event?.request;
    const status = ev.event?.response?.status;
    const head = `${when(ev.eventTimestamp)} `;
    const where = `${req?.method ?? "?"} ${pathOf(req?.url)}`;
    const ray = req?.headers?.["cf-ray"] ? ` cf-ray=${req.headers["cf-ray"]}` : "";
    if (typeof status === "number" && status >= 500) out.push(`${head}${status} ${where}${ray}`);
    for (const m of cacheLogs(ev.logs)) out.push(`${head}${where}: ${m}`);
    if (ev.outcome && ev.outcome !== "ok") {
      const exc = (ev.exceptions ?? []).map((e) => `${e.name ?? "Error"}: ${e.message ?? ""}`).join("; ");
      out.push(`${head}${ev.outcome} ${where}${ray}${exc ? ` ${exc}` : ""}`);
    }
  }
  return out;
}

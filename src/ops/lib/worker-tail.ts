/**
 * REQ-10956 (INC-030): resumen puro del registro en vivo del Worker (`wrangler tail --format json`, un evento JSON por
 * línea). Se queda solo con lo que sirve para explicar un 5xx de `/en`: peticiones con respuesta 5xx, invocaciones que
 * acabaron en excepción y los avisos de la caché de páginas («[cache] …», `src/perf/worker-cache.ts`). Una línea que
 * no sea JSON (avisos del propio wrangler) se conserva tal cual. Sin I/O: el script `worker-tail-resumen.ts` lee el
 * archivo y escribe el resumen.
 */
import { sinTokens } from "./clientError";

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
  // REQ-12265: el resumen es público: sin parámetros y con los tramos que parecen token tapados.
  try { return sinTokens(new URL(url).pathname); } catch { return limpiar(url); }
}

// REQ-12265: texto libre de los avisos: fuera correos, parámetros de URL y cadenas que parecen token.
const limpiar = (s: string) => s
  .replace(/[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/g, ":correo")
  .replace(/\?[\w%.-]+=[^\s"')]*/g, "?:x")
  .replace(/(?=[\w-]*\d)[\w-]{24,}/g, ":id");

const ERROR_MAX = 1500;
const text = (l: TailLog) => limpiar((l.message ?? []).map((m) => (typeof m === "string" ? m : JSON.stringify(m))).join(" "));

function cacheLogs(logs: TailLog[] | undefined): string[] {
  return (logs ?? []).map(text).filter((m) => m.includes(CACHE_TAG));
}

/** REQ-10956 (deploy 50145104415): el `console.error` del Worker, donde Next.js deja el stack; cortado a ERROR_MAX. */
function errorLogs(logs: TailLog[] | undefined): string[] {
  return (logs ?? []).filter((l) => l.level === "error").map(text).filter((m) => !m.includes(CACHE_TAG))
    .map((m) => (m.length > ERROR_MAX ? `${m.slice(0, ERROR_MAX)}…` : m));
}

export function tailHighlights(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    let ev: TailEvent;
    try { ev = JSON.parse(line) as TailEvent; } catch { out.push(limpiar(line)); continue; }
    const req = ev.event?.request;
    const status = ev.event?.response?.status;
    const head = `${when(ev.eventTimestamp)} `;
    const where = `${req?.method ?? "?"} ${pathOf(req?.url)}`;
    const ray = req?.headers?.["cf-ray"] ? ` cf-ray=${req.headers["cf-ray"]}` : "";
    if (typeof status === "number" && status >= 500) out.push(`${head}${status} ${where}${ray}`);
    for (const m of cacheLogs(ev.logs)) out.push(`${head}${where}: ${m}`);
    for (const m of errorLogs(ev.logs)) out.push(`${head}${where}: error ${m}`); // REQ-10956
    if (ev.outcome && ev.outcome !== "ok") {
      const exc = (ev.exceptions ?? []).map((e) => `${e.name ?? "Error"}: ${limpiar(e.message ?? "")}`).join("; ");
      out.push(`${head}${ev.outcome} ${where}${ray}${exc ? ` ${exc}` : ""}`);
    }
  }
  return out;
}

/**
 * REQ-10956: `wrangler tail --format json` escribe cada evento con sangría (el objeto abre con «{» y cierra con «}» en
 * la columna 0). Devuelve un texto por evento (el objeto entero en una sola cadena) y, tal cual, cada línea suelta de
 * nivel 0 que no sea JSON (avisos de wrangler). Un registro de una línea por evento sale igual.
 */
export function splitTailEvents(text: string): string[] {
  const out: string[] = [];
  let buffer: string[] | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (buffer) {
      buffer.push(line);
      if (line === "}") { out.push(buffer.join("\n")); buffer = null; }
      continue;
    }
    if (!line.trim()) continue;
    if (line === "{") { buffer = [line]; continue; }
    out.push(line);
  }
  if (buffer) out.push(buffer.join("\n"));
  return out;
}

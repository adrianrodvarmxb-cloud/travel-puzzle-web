// Banderas consolidadas: una sola variable JSON `FLAGS` en lugar de decenas de variables de texto, porque el Worker
// está en el tope de 128 variables de Cloudflare (error 10055). Lógica pura; worker.ts la aplica antes de OpenNext.
export const FLAGS_VAR = "FLAGS";
// Solo banderas: nunca secretos, URLs ni números de teléfono.
const NOMBRE_VALIDO = /^[A-Z][A-Z0-9_]*(_ENABLED|_ON|_MODO)$/;

/** REQ-11662: JSON de FLAGS → pares nombre/valor en texto; un JSON malo o un nombre no permitido se descarta sin tumbar nada. */
export function leerFlags(raw: unknown): Record<string, string> {
  if (typeof raw !== "string" || !raw.trim()) return {};
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    console.warn("[flags] FLAGS no es JSON válido; se ignora");
    return {};
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(json)) {
    if (NOMBRE_VALIDO.test(k) && (typeof v === "string" || typeof v === "boolean" || typeof v === "number")) out[k] = String(v);
  }
  return out;
}

/** REQ-11662: env con las banderas de FLAGS que le faltan; si la variable vieja existe, manda. Sin cambios, devuelve el mismo env. */
export function conBanderas<T extends object>(env: T): T {
  const e = env as Record<string, unknown>;
  const nuevas = Object.entries(leerFlags(e[FLAGS_VAR])).filter(([k]) => e[k] === undefined);
  return nuevas.length ? ({ ...env, ...Object.fromEntries(nuevas) } as T) : env;
}

/** REQ-11663: arma el JSON de FLAGS desde las variables actuales de wrangler (solo banderas), para el segundo PR. */
export function consolidarFlags(vars: Record<string, string>): string {
  return JSON.stringify(Object.fromEntries(Object.entries(vars).filter(([k]) => NOMBRE_VALIDO.test(k) && k !== FLAGS_VAR)));
}

/** REQ-11662: texto de wrangler.jsonc con las banderas de FLAGS como líneas `"NOMBRE": "valor",` (las sueltas mandan); para lectores de texto y pruebas. */
export function expandirWrangler(jsonc: string): string {
  const m = jsonc.match(/"FLAGS":\s*("(?:[^"\\]|\\.)*")/);
  if (!m) return jsonc;
  const flags = leerFlags(JSON.parse(m[1]));
  const sueltas = new Set([...jsonc.matchAll(/"([A-Z][A-Z0-9_]*)":\s*"/g)].map((x) => x[1]));
  const lineas = Object.entries(flags).filter(([k]) => !sueltas.has(k)).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  return jsonc.replace(m[0], () => `${lineas.join("\n")}\n    ${m[0]}`);
}

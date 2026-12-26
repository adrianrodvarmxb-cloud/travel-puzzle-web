/**
 * REQ-11356 · REQ-11358 (frente #1206): zona horaria del destino de un tour con API (Tangol, Big Bus) y su inicio en
 * UTC. La base no guarda la zona de cada ciudad: se toma del país (ISO-2) y, en los países con varias zonas, de la
 * ciudad. Lo que no esté aquí devuelve null y quien llama no afirma una hora UTC (recordatorio sin «mañana del tour»,
 * calendario con hora flotante). Puro: solo `Intl` con zona fija y "en-US" (servidor, determinista, INC-001).
 */

const POR_PAIS: Readonly<Record<string, string>> = {
  AR: "America/Argentina/Buenos_Aires", UY: "America/Montevideo", PY: "America/Asuncion", CL: "America/Santiago",
  PE: "America/Lima", BO: "America/La_Paz", EC: "America/Guayaquil", CO: "America/Bogota", VE: "America/Caracas",
  BR: "America/Sao_Paulo", CR: "America/Costa_Rica", PA: "America/Panama", GT: "America/Guatemala", CU: "America/Havana",
  DO: "America/Santo_Domingo", MX: "America/Mexico_City", ES: "Europe/Madrid", FR: "Europe/Paris", IT: "Europe/Rome",
  DE: "Europe/Berlin", GB: "Europe/London", PT: "Europe/Lisbon", NL: "Europe/Amsterdam", AT: "Europe/Vienna",
  HU: "Europe/Budapest", CZ: "Europe/Prague", AE: "Asia/Dubai", HK: "Asia/Hong_Kong", SG: "Asia/Singapore",
  // REQ-12341: los demás países con viajes publicados.
  CN: "Asia/Shanghai", IN: "Asia/Kolkata", NP: "Asia/Kathmandu", LK: "Asia/Colombo", MY: "Asia/Kuala_Lumpur", JO: "Asia/Amman",
  OM: "Asia/Muscat", GR: "Europe/Athens", IE: "Europe/Dublin", BE: "Europe/Brussels",
};

/** Países con más de una zona: la ciudad decide; sin coincidencia, la del país (la más poblada). */
const POR_CIUDAD: readonly [string, RegExp, string][] = [
  ["MX", /canc[uú]n|quintana roo|playa del carmen|tulum|cozumel|holbox|bacalar/i, "America/Cancun"],
  ["MX", /tijuana|mexicali|ensenada/i, "America/Tijuana"],
  ["MX", /la paz|los cabos|cabo san lucas|mazatl[aá]n/i, "America/Mazatlan"],
  ["BR", /manaus|amazonas/i, "America/Manaus"],
  ["CL", /isla de pascua|easter island|rapa nui/i, "Pacific/Easter"],
  ["EC", /gal[aá]pagos/i, "Pacific/Galapagos"],
  ["ES", /canarias|tenerife|gran canaria|lanzarote/i, "Atlantic/Canary"],
  ["US", /new york|nueva york|washington|boston|miami|orlando/i, "America/New_York"],
  ["AU", /s[ií]dney|sydney/i, "Australia/Sydney"],
  ["CA", /vancouver/i, "America/Vancouver"],
  ["US", /chicago/i, "America/Chicago"],
  ["US", /las vegas|los [aá]ngeles|san francisco|san diego/i, "America/Los_Angeles"],
];

/** Zona IANA del destino o null si no se sabe. */
// REQ-11356 REQ-11358
export function zonaDeDestino(pais: string | null | undefined, ciudad: string | null | undefined): string | null {
  const iso = (pais ?? "").trim().toUpperCase();
  const c = (ciudad ?? "").trim();
  const porCiudad = POR_CIUDAD.find(([p, re]) => p === iso && re.test(c));
  if (porCiudad) return porCiudad[2];
  return POR_PAIS[iso] ?? null;
}

const HORA = /^(\d{2}):(\d{2})/;
const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Minutos que la zona está adelantada a UTC en ese instante (negativo en América). */
function desfaseMin(tz: string, ms: number): number | null {
  try {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    return Math.round((local - ms) / 60_000);
  } catch {
    return null;
  }
}

/**
 * "2026-12-20" + "08:00" en la zona del destino → "2026-12-20 11:00:00" (UTC, el formato de `eventUtcDate`).
 * null si falta la hora, la fecha no se entiende o no hay zona.
 */
// REQ-11356 REQ-11358
export function inicioUtc(fecha: string, hora: string | null | undefined, tz: string | null): string | null {
  const d = FECHA.exec(fecha.trim());
  const h = HORA.exec((hora ?? "").trim());
  if (!d || !h || !tz) return null;
  const naive = Date.UTC(+d[1], +d[2] - 1, +d[3], +h[1], +h[2]);
  // Dos pasadas: el desfase del instante aproximado y luego el del instante corregido (cambios de horario).
  const o1 = desfaseMin(tz, naive);
  if (o1 === null) return null;
  const o2 = desfaseMin(tz, naive - o1 * 60_000) ?? o1;
  return new Date(naive - o2 * 60_000).toISOString().slice(0, 19).replace("T", " ");
}

/** "2026-12-20" + "08:00" → "2026-12-20 08:00:00" (hora local, sin zona). null si falta algo. */
// REQ-11356
export function inicioLocal(fecha: string, hora: string | null | undefined): string | null {
  const d = FECHA.exec(fecha.trim());
  const h = HORA.exec((hora ?? "").trim());
  return d && h ? `${d[1]}-${d[2]}-${d[3]} ${h[1]}:${h[2]}:00` : null;
}

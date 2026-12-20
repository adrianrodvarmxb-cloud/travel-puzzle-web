/** REQ-10966 / REQ-11698 · Utilidades de las pruebas de Hotelbeds (hoteles, actividades): fechas y forma sin valores. */

export function masDias(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Forma de una respuesta sin valores: llaves y tipos, para guardar fixtures reales sin montos. */
export function forma(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return v.length ? [forma(v[0], depth + 1), `…${v.length}`] : [];
  if (v && typeof v === "object" && depth < 6) return Object.fromEntries(Object.entries(v).filter(([k]) => k !== "auditData").map(([k, x]) => [k, forma(x, depth + 1)]));
  return typeof v;
}

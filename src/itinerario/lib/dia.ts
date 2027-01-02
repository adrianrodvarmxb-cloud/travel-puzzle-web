/** Puro · lo que es del día o del aviso: el mapa con todos sus puntos y el cambio de fecha que avisó el operador. */

// REQ-12503: sin llave ni librería de mapas: Google Maps con los puntos del día como paradas (admite 9 intermedias).
export function mapaDelDia(piezas: readonly { estado: string; mapa: string | null }[]): string | null {
  const puntos = [...new Set(piezas.flatMap((p) => (p.estado !== "cancelada" && p.mapa ? [new URL(p.mapa).searchParams.get("query") ?? ""] : [])).filter(Boolean))];
  if (!puntos.length) return null;
  if (puntos.length === 1) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(puntos[0])}`;
  const q = new URLSearchParams({ api: "1", origin: puntos[0], destination: puntos.at(-1)! });
  if (puntos.length > 2) q.set("waypoints", puntos.slice(1, -1).slice(0, 9).join("|"));
  return `https://www.google.com/maps/dir/?${q}`;
}

// REQ-12502: las marcas las escribe la vigilancia diaria (`acompanamiento/lib/vigilancia.ts`, clave del cambio) y
// llegan en orden de envío: manda el último aviso.
// shortcut: las marcas no se repiten; si la fecha va y viene dos veces al mismo día manda la primera. Guardar la fecha vigente si pasa.
export function cambioDeMarcas(marcas: readonly string[]): string | null {
  return marcas.flatMap((m) => /^viaje_vigilancia_fecha_(\d{4}-\d{2}-\d{2})$/.exec(m)?.[1] ?? []).at(-1) ?? null;
}

/** REQ-11012: ancho de las fotos del carrusel de continentes (tarjeta ≤ 600 px). */
export const ROTATOR_WIDTH = 640;

/** REQ-11012: índices a montar: la anterior (para el desvanecido), la visible y la siguiente; sin repetir. */
// REQ-11012
export function slidesToMount(len: number, i: number): number[] {
  if (len <= 0) return [];
  const out: number[] = [];
  for (const n of [(i - 1 + len) % len, i, (i + 1) % len]) if (!out.includes(n)) out.push(n);
  return out;
}

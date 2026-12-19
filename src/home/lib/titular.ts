/** REQ-11604: el titular del hero en dos pesos, como el logotipo de marca: hasta la primera coma va ligero y el resto seminegrita. */
export function partirTitular(h: string): { ligera: string; fuerte: string } {
  const i = h.indexOf(",");
  if (i < 0) return { ligera: "", fuerte: h };
  return { ligera: h.slice(0, i + 1), fuerte: h.slice(i + 1) };
}

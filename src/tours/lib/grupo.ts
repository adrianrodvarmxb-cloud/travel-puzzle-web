/** REQ-11904: un «Desde» por persona que exige grupo dice desde cuántas personas (como Viator y GetYourGuide). Puro. */
const TEXTO: Record<string, (n: number) => string> = {
  es: (n) => `con ${n} o más personas`,
  en: (n) => `for ${n} or more people`,
  pt: (n) => `para ${n} ou mais pessoas`,
  fr: (n) => `à partir de ${n} personnes`,
  de: (n) => `ab ${n} Personen`,
  it: (n) => `per ${n} o più persone`,
};

/** Personas mínimas para pagar la tarifa de adulto más baja; 1 si vale para una sola (o no hay tarifas). */
// REQ-11904
export function grupoMinimo(tarifas: readonly { paxFrom: number | null; rackAdult: number }[]): number {
  if (!tarifas.length) return 1;
  const minimo = Math.min(...tarifas.map((r) => r.rackAdult));
  return Math.max(1, Math.min(...tarifas.filter((r) => r.rackAdult === minimo).map((r) => r.paxFrom ?? 1)));
}

// REQ-11904
export function textoGrupo(n: number | null | undefined, lang: string): string | null {
  return n && n > 1 ? (TEXTO[lang] ?? TEXTO.en)(n) : null;
}

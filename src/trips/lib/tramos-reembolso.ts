/**
 * REQ-10915: los tramos de cancelación como plazos que no se traslapan («46 días antes o más», «De 45 a 30 días antes»,
 * «Menos de 3 días antes») con lo que se reembolsa en cada uno. Una sola redacción para la ficha, el carrito y el
 * comprobante. Puro.
 */
export interface TramoReembolso { plazo: string; reembolso: string; /** Los dos juntos, para el correo y los textos corridos. */ linea: string }

type Texto = { mas: (d: number) => string; rango: (a: number, b: number) => string; justo: (d: number) => string; menos: (d: number) => string; pct: (p: number) => string; de: (p: string) => string; nada: string; siCancelas: string; teReembolsamos: string };
const T: Record<"es" | "en" | "pt" | "fr" | "de" | "it", Texto> = {
  es: { mas: (d) => `${d} días antes o más`, rango: (a, b) => `De ${a} a ${b} días antes`, justo: (d) => `${d} días antes`, menos: (d) => d === 1 ? "Menos de 1 día antes" : `Menos de ${d} días antes`, pct: (p) => `${p} %`, de: (p) => `${p} de reembolso`, nada: "Sin reembolso", siCancelas: "Si cancelas", teReembolsamos: "Te reembolsamos" },
  en: { mas: (d) => `${d} days before or more`, rango: (a, b) => `${a} to ${b} days before`, justo: (d) => `${d} days before`, menos: (d) => d === 1 ? "Less than 1 day before" : `Less than ${d} days before`, pct: (p) => `${p}%`, de: (p) => `${p} refund`, nada: "No refund", siCancelas: "If you cancel", teReembolsamos: "You get back" },
  pt: { mas: (d) => `${d} dias antes ou mais`, rango: (a, b) => `De ${a} a ${b} dias antes`, justo: (d) => `${d} dias antes`, menos: (d) => d === 1 ? "Menos de 1 dia antes" : `Menos de ${d} dias antes`, pct: (p) => `${p}%`, de: (p) => `${p} de reembolso`, nada: "Sem reembolso", siCancelas: "Se você cancelar", teReembolsamos: "Reembolsamos" },
  fr: { mas: (d) => `${d} jours avant ou plus`, rango: (a, b) => `De ${a} à ${b} jours avant`, justo: (d) => `${d} jours avant`, menos: (d) => d === 1 ? "Moins de 1 jour avant" : `Moins de ${d} jours avant`, pct: (p) => `${p} %`, de: (p) => `${p} remboursés`, nada: "Aucun remboursement", siCancelas: "Si vous annulez", teReembolsamos: "Nous remboursons" },
  de: { mas: (d) => `${d} Tage vorher oder mehr`, rango: (a, b) => `${a} bis ${b} Tage vorher`, justo: (d) => `${d} Tage vorher`, menos: (d) => d === 1 ? "Weniger als 1 Tag vorher" : `Weniger als ${d} Tage vorher`, pct: (p) => `${p} %`, de: (p) => `${p} Erstattung`, nada: "Keine Erstattung", siCancelas: "Bei Stornierung", teReembolsamos: "Erstattung" },
  it: { mas: (d) => `${d} giorni prima o più`, rango: (a, b) => `Da ${a} a ${b} giorni prima`, justo: (d) => `${d} giorni prima`, menos: (d) => d === 1 ? "Meno di 1 giorno prima" : `Meno di ${d} giorni prima`, pct: (p) => `${p}%`, de: (p) => `${p} di rimborso`, nada: "Nessun rimborso", siCancelas: "Se cancelli", teReembolsamos: "Ti rimborsiamo" },
};
/** «1 días antes» → «1 día antes», en los 6 idiomas. */
const singular = (s: string) => s.replace(/^1 (día|day|dia|jour|Tag|giorn)(?:s|e|i)\b/, (_, d) => `1 ${d === "giorn" ? "giorno" : d}`);
const texto = (lang: string): Texto => T[lang as keyof typeof T] ?? T.en;

/** REQ-10915: los encabezados de la tabla de tramos. */
export const encabezadosReembolso = (lang: string): { plazo: string; reembolso: string } => ({ plazo: texto(lang).siCancelas, reembolso: texto(lang).teReembolsamos });

/** REQ-10915: un renglón por tramo, del plazo más largo al más corto. */
// REQ-10915
export function tramosReembolso(tiers: readonly { daysBefore: number; refundPct: number }[], lang: string): TramoReembolso[] {
  const t = texto(lang);
  return [...tiers].sort((a, b) => b.daysBefore - a.daysBefore).map(({ daysBefore: d, refundPct }, i, orden) => {
    const previo = orden[i - 1]?.daysBefore;
    const plazo = previo === undefined ? t.mas(d) : d === 0 ? t.menos(previo) : previo - 1 === d ? t.justo(d) : t.rango(previo - 1, d);
    const reembolso = refundPct > 0 ? t.pct(refundPct) : t.nada;
    return { plazo: singular(plazo), reembolso, linea: `${singular(plazo)}: ${refundPct > 0 ? t.de(reembolso) : reembolso.toLowerCase()}.` };
  });
}

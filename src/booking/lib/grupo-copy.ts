/** REQ-12334 · Aviso de precio por grupo en los pasos de reserva (UX-101 y UX-52: la aclaración va donde surge la duda). Puro. */
import type { FichaLang } from "@/ficha/lib/model";

// REQ-12334. Texto aprobado por el PO el 24-12-2026: «en total · De 1 a 7 personas» (no «por grupo», no se entendía).
type Copia = { total: string; rango: (n: number) => string; nota: (n: number) => string; excede: (n: number) => string };
export const GRUPO_COPY: Record<FichaLang, Copia> = {
  es: { total: "en total", rango: (n) => (n === 1 ? "Para 1 persona" : `De 1 a ${n} personas`), nota: (n) => (n === 1 ? "Precio para 1 persona." : `Precio en total: de 1 a ${n} personas pagan lo mismo.`), excede: (n) => `Este precio es para hasta ${n} personas. Para más, pregúntale a Mila.` },
  en: { total: "in total", rango: (n) => (n === 1 ? "For 1 person" : `For 1 to ${n} people`), nota: (n) => (n === 1 ? "Price for 1 person." : `Total price: 1 to ${n} people pay the same.`), excede: (n) => `This price covers up to ${n} people. For more, ask Mila.` },
  pt: { total: "no total", rango: (n) => (n === 1 ? "Para 1 pessoa" : `De 1 a ${n} pessoas`), nota: (n) => (n === 1 ? "Preço para 1 pessoa." : `Preço total: de 1 a ${n} pessoas pagam o mesmo.`), excede: (n) => `Este preço é para até ${n} pessoas. Para mais, pergunte à Mila.` },
  fr: { total: "au total", rango: (n) => (n === 1 ? "Pour 1 personne" : `De 1 à ${n} personnes`), nota: (n) => (n === 1 ? "Prix pour 1 personne." : `Prix total : de 1 à ${n} personnes paient le même prix.`), excede: (n) => `Ce prix couvre jusqu’à ${n} personnes. Au-delà, demandez à Mila.` },
  de: { total: "insgesamt", rango: (n) => (n === 1 ? "Für 1 Person" : `Für 1 bis ${n} Personen`), nota: (n) => (n === 1 ? "Preis für 1 Person." : `Gesamtpreis: 1 bis ${n} Personen zahlen dasselbe.`), excede: (n) => `Dieser Preis gilt für bis zu ${n} Personen. Für mehr fragen Sie Mila.` },
  it: { total: "in totale", rango: (n) => (n === 1 ? "Per 1 persona" : `Da 1 a ${n} persone`), nota: (n) => (n === 1 ? "Prezzo per 1 persona." : `Prezzo totale: da 1 a ${n} persone pagano lo stesso.`), excede: (n) => `Questo prezzo vale fino a ${n} persone. Per di più, chiedi a Mila.` },
};

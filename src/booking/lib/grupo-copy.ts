/** REQ-12334 · Aviso de precio por grupo en los pasos de reserva (UX-101 y UX-52: la aclaración va donde surge la duda). Puro. */
import type { FichaLang } from "@/ficha/lib/model";

// REQ-12334
export const GRUPO_COPY: Record<FichaLang, { nota: (n: number) => string; excede: (n: number) => string }> = {
  es: { nota: (n) => `Precio por todo el grupo: de 1 a ${n} personas pagan lo mismo.`, excede: (n) => `Este precio es para hasta ${n} personas. Para más, pregúntale a Mila.` },
  en: { nota: (n) => `One price for the whole group: 1 to ${n} people pay the same.`, excede: (n) => `This price covers up to ${n} people. For more, ask Mila.` },
  pt: { nota: (n) => `Preço pelo grupo inteiro: de 1 a ${n} pessoas pagam o mesmo.`, excede: (n) => `Este preço é para até ${n} pessoas. Para mais, pergunte à Mila.` },
  fr: { nota: (n) => `Un seul prix pour le groupe : de 1 à ${n} personnes paient le même prix.`, excede: (n) => `Ce prix couvre jusqu’à ${n} personnes. Au-delà, demandez à Mila.` },
  de: { nota: (n) => `Ein Preis für die ganze Gruppe: 1 bis ${n} Personen zahlen dasselbe.`, excede: (n) => `Dieser Preis gilt für bis zu ${n} Personen. Für mehr fragen Sie Mila.` },
  it: { nota: (n) => `Un prezzo per tutto il gruppo: da 1 a ${n} persone pagano lo stesso.`, excede: (n) => `Questo prezzo vale fino a ${n} persone. Per di più, chiedi a Mila.` },
};

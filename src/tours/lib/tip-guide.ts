/**
 * Free tour: cómo funciona la propina y cuánto se sugiere según la región del tour. Pura.
 * Montos orientativos (decisión del PO, 3 nov 2026); la propina siempre es voluntaria.
 */
import { continentOf } from "@/home/lib/continents";

/** Etiqueta de los tours sin costo, igual en todos los idiomas. */
export const FREE_TOUR_LABEL = "Free tour";

export type TipRegion = "europa" | "norteamerica" | "latam" | "otros";

export function tipRegion(countryCode: string | null | undefined): TipRegion {
  const code = (countryCode ?? "").trim().toUpperCase();
  if (code === "US" || code === "CA") return "norteamerica";
  const c = continentOf(code);
  if (c === "europa") return "europa";
  if (c === "america-norte" || c === "america-sur") return "latam";
  return "otros";
}

export interface TipGuide {
  title: string;
  intro: string;
  /** Monto sugerido para la región del tour; null si no hay referencia. */
  amount: string | null;
  amountLabel: string;
  tips: string[];
}

const ES = {
  title: "¿Cómo funciona un free tour?",
  intro: "Reservar no cuesta. Al terminar, cada quien le da al guía lo que considere justo según su experiencia: es una propina voluntaria.",
  amountLabel: "Sugerido en este destino",
  amounts: {
    europa: "€10 a €15 por persona (€20 o más si fue excepcional)",
    norteamerica: "$10 a $20 USD por persona",
    latam: "el equivalente a $5 a $10 USD por persona, en moneda local",
    otros: null,
  } as Record<TipRegion, string | null>,
  tips: ["Paga en efectivo al terminar el recorrido.", "Lleva billetes chicos o cambio."],
};

const EN: typeof ES = {
  title: "How does a free tour work?",
  intro: "Booking costs nothing. At the end, each person gives the guide what they think is fair for the experience: it's a voluntary tip.",
  amountLabel: "Suggested in this destination",
  amounts: {
    europa: "€10 to €15 per person (€20+ if it was exceptional)",
    norteamerica: "$10 to $20 USD per person",
    latam: "the equivalent of $5 to $10 USD per person, in local currency",
    otros: null,
  },
  tips: ["Pay in cash at the end of the experience.", "Bring small bills or change."],
};

// REQ-11427 REQ-11527: pt/fr/de/it con texto propio (antes caían al inglés). Mismos montos orientativos.
const OTROS: Record<string, typeof ES> = {
  pt: {
    title: "Como funciona um free tour?",
    intro: "Reservar não custa nada. No final, cada um dá ao guia o que achar justo pela experiência: é uma gorjeta voluntária.",
    amountLabel: "Sugerido neste destino",
    amounts: { europa: "€10 a €15 por pessoa (€20 ou mais se foi excepcional)", norteamerica: "$10 a $20 USD por pessoa", latam: "o equivalente a $5 a $10 USD por pessoa, em moeda local", otros: null },
    tips: ["Pague em dinheiro no final do passeio.", "Leve notas pequenas ou trocado."],
  },
  fr: {
    title: "Comment fonctionne un free tour ?",
    intro: "Réserver ne coûte rien. À la fin, chacun donne au guide ce qu'il estime juste pour l'expérience : c'est un pourboire volontaire.",
    amountLabel: "Suggéré dans cette destination",
    amounts: { europa: "10 € à 15 € par personne (20 € ou plus si c'était exceptionnel)", norteamerica: "10 $ à 20 $ USD par personne", latam: "l'équivalent de 5 $ à 10 $ USD par personne, en monnaie locale", otros: null },
    tips: ["Payez en espèces à la fin de la visite.", "Prévoyez des petits billets ou de la monnaie."],
  },
  de: {
    title: "Wie funktioniert eine Free tour?",
    intro: "Die Buchung kostet nichts. Am Ende gibt jeder dem Guide, was er für das Erlebnis angemessen findet: ein freiwilliges Trinkgeld.",
    amountLabel: "Empfohlen an diesem Reiseziel",
    amounts: { europa: "10 € bis 15 € pro Person (20 € oder mehr, wenn es außergewöhnlich war)", norteamerica: "10 bis 20 USD pro Person", latam: "umgerechnet 5 bis 10 USD pro Person, in Landeswährung", otros: null },
    tips: ["Zahlen Sie am Ende der Tour bar.", "Bringen Sie kleine Scheine oder Kleingeld mit."],
  },
  it: {
    title: "Come funziona un free tour?",
    intro: "Prenotare non costa nulla. Alla fine, ognuno dà alla guida quello che ritiene giusto per l'esperienza: è una mancia volontaria.",
    amountLabel: "Suggerito in questa destinazione",
    amounts: { europa: "da 10 € a 15 € a persona (20 € o più se è stato eccezionale)", norteamerica: "da 10 $ a 20 $ USD a persona", latam: "l'equivalente di 5-10 $ USD a persona, in valuta locale", otros: null },
    tips: ["Paga in contanti alla fine del tour.", "Porta banconote di piccolo taglio o spiccioli."],
  },
};

export function tipGuide(countryCode: string | null | undefined, lang: string): TipGuide {
  const t = lang === "es" ? ES : OTROS[lang] ?? EN;
  return { title: t.title, intro: t.intro, amount: t.amounts[tipRegion(countryCode)], amountLabel: t.amountLabel, tips: t.tips };
}

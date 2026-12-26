/**
 * REQ-12421 · Gran Lujo de Fantástica China: tabla de lo máximo que paga el cliente si cancela (dictámenes
 * legal/consulta-legal 2026-12-25 v3 y v4). Es un tope: se cobra solo el costo real del operador. La leen la ficha, el
 * carrito, el comprobante y Mila. Apagada con `GRAN_LUJO_TABLA_ON` (dentro de FLAGS). Puro: el día llega por parámetro.
 */
import { shortDateIn, type CartLang } from "@/cart/lib/copy";
import { pideCancelacionPorReserva } from "./cancelacion-respaldo";

/** Cargo máximo según los días que faltan para llegar; cada fila vale desde `dias` hacia arriba. */
const TRAMOS = [{ dias: 46, pct: 25 }, { dias: 30, pct: 40 }, { dias: 20, pct: 60 }, { dias: 0, pct: 100 }] as const;
/** Condición del dictamen v4: se venden con 60 días o más, así los 5 días sin costo nunca chocan con la fila del 40 %. */
const AVISO_MINIMO_DIAS = 60;

export const granLujoEncendido = (): boolean => process.env.GRAN_LUJO_TABLA_ON === "true";
export const granLujoConTabla = (tripId: string | null | undefined): boolean => granLujoEncendido() && pideCancelacionPorReserva(tripId);

const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const sumar = (f: string, n: number) => { const d = dia(f); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
/** Hoy en el centro de México (UTC−6, sin horario de verano). */
export const hoyMexico = (ahora: Date = new Date()): string => iso(new Date(ahora.getTime() - 6 * 3600_000));

/** Descansos obligatorios (LFT 74) que caen en día fijo o en lunes. */
function festivo(d: Date): boolean {
  const m = d.getUTCMonth() + 1, n = d.getUTCDate(), lunes = d.getUTCDay() === 1;
  return (m === 1 && n === 1) || (m === 5 && n === 1) || (m === 9 && n === 16) || (m === 12 && n === 25)
    || (lunes && ((m === 2 && n <= 7) || (m === 3 && n >= 15 && n <= 21) || (m === 11 && n >= 15 && n <= 21)));
}

/** LFPC art. 56: 5 días hábiles después de la compra sin costo; devuelve el último. */
export function fechaSinCargo(compra: string): string {
  let f = compra;
  for (let habiles = 0; habiles < 5;) {
    f = sumar(f, 1);
    const d = dia(f);
    if (d.getUTCDay() % 6 !== 0 && !festivo(d)) habiles++;
  }
  return f;
}

interface Copy {
  gratisHasta: (f: string) => string; despues: string; ver: string; titulo: string; cuando: string; maximo: string; gratis: string; cerrar: string;
  hasta: (f: string) => string; entre: (a: string, b: string) => string; desde: (f: string) => string; relativas: readonly [string, string, string, string];
  sub: (llegada: string, personas: number | undefined, total: string) => string; pie: string;
}

const COPY: Record<CartLang, Copy> = {
  es: { gratisHasta: (f) => `Cancelación gratis hasta el ${f}`, despues: "Después, cargo del 25 al 100 % según la fecha.", ver: "Ver fechas y montos", titulo: "Si cancelas", cuando: "Cuándo cancelas", maximo: "Lo máximo que pagas", gratis: "Gratis", cerrar: "Cerrar",
    hasta: (f) => `Hasta el ${f}`, entre: (a, b) => `Del ${a} al ${b}`, desde: (f) => `Del ${f} en adelante`,
    relativas: ["Después, con más de 45 días antes de tu llegada", "De 45 a 30 días antes", "De 29 a 20 días antes", "19 días antes o menos"],
    sub: (l, p, t) => [`Llegada ${l}`, p && `${p} ${p === 1 ? "persona" : "personas"}`, `Total ${t}`].filter(Boolean).join(" · "),
    pie: "Si el operador cobra menos, pagas solo eso y te devolvemos el resto. Nunca pagas más sin autorizarlo antes." },
  en: { gratisHasta: (f) => `Free cancellation until ${f}`, despues: "After that, a charge of 25 to 100% depending on the date.", ver: "See dates and amounts", titulo: "If you cancel", cuando: "When you cancel", maximo: "The most you pay", gratis: "Free", cerrar: "Close",
    hasta: (f) => `Until ${f}`, entre: (a, b) => `${a} to ${b}`, desde: (f) => `From ${f} on`,
    relativas: ["After that, more than 45 days before arrival", "45 to 30 days before", "29 to 20 days before", "19 days before or less"],
    sub: (l, p, t) => [`Arrival ${l}`, p && `${p} ${p === 1 ? "traveler" : "travelers"}`, `Total ${t}`].filter(Boolean).join(" · "),
    pie: "If the operator charges less, you pay only that and we refund the rest. You never pay more without authorizing it first." },
  pt: { gratisHasta: (f) => `Cancelamento grátis até ${f}`, despues: "Depois, cobrança de 25 a 100 % conforme a data.", ver: "Ver datas e valores", titulo: "Se você cancelar", cuando: "Quando você cancela", maximo: "O máximo que você paga", gratis: "Grátis", cerrar: "Fechar",
    hasta: (f) => `Até ${f}`, entre: (a, b) => `De ${a} a ${b}`, desde: (f) => `A partir de ${f}`,
    relativas: ["Depois, com mais de 45 dias antes da chegada", "De 45 a 30 dias antes", "De 29 a 20 dias antes", "19 dias antes ou menos"],
    sub: (l, p, t) => [`Chegada ${l}`, p && `${p} ${p === 1 ? "pessoa" : "pessoas"}`, `Total ${t}`].filter(Boolean).join(" · "),
    pie: "Se o operador cobrar menos, você paga só isso e devolvemos o restante. Você nunca paga mais sem autorizar antes." },
  fr: { gratisHasta: (f) => `Annulation gratuite jusqu'au ${f}`, despues: "Ensuite, des frais de 25 à 100 % selon la date.", ver: "Voir les dates et les montants", titulo: "Si vous annulez", cuando: "Quand vous annulez", maximo: "Le maximum que vous payez", gratis: "Gratuit", cerrar: "Fermer",
    hasta: (f) => `Jusqu'au ${f}`, entre: (a, b) => `Du ${a} au ${b}`, desde: (f) => `À partir du ${f}`,
    relativas: ["Ensuite, plus de 45 jours avant l'arrivée", "De 45 à 30 jours avant", "De 29 à 20 jours avant", "19 jours avant ou moins"],
    sub: (l, p, t) => [`Arrivée ${l}`, p && `${p} ${p === 1 ? "personne" : "personnes"}`, `Total ${t}`].filter(Boolean).join(" · "),
    pie: "Si l'opérateur facture moins, vous ne payez que cela et nous vous remboursons le reste. Vous ne payez jamais plus sans l'avoir autorisé." },
  de: { gratisHasta: (f) => `Kostenlose Stornierung bis ${f}`, despues: "Danach Kosten von 25 bis 100 % je nach Datum.", ver: "Daten und Beträge ansehen", titulo: "Wenn du stornierst", cuando: "Zeitpunkt der Stornierung", maximo: "Du zahlst höchstens", gratis: "Kostenlos", cerrar: "Schließen",
    hasta: (f) => `Bis ${f}`, entre: (a, b) => `${a} bis ${b}`, desde: (f) => `Ab ${f}`,
    relativas: ["Danach, mehr als 45 Tage vor der Ankunft", "45 bis 30 Tage vorher", "29 bis 20 Tage vorher", "19 Tage vorher oder weniger"],
    sub: (l, p, t) => [`Ankunft ${l}`, p && `${p} ${p === 1 ? "Person" : "Personen"}`, `Gesamt ${t}`].filter(Boolean).join(" · "),
    pie: "Berechnet der Veranstalter weniger, zahlst du nur das und wir erstatten den Rest. Du zahlst nie mehr, ohne es vorher zu autorisieren." },
  it: { gratisHasta: (f) => `Cancellazione gratuita fino al ${f}`, despues: "Dopo, un addebito dal 25 al 100 % secondo la data.", ver: "Vedi date e importi", titulo: "Se cancelli", cuando: "Quando cancelli", maximo: "Il massimo che paghi", gratis: "Gratis", cerrar: "Chiudi",
    hasta: (f) => `Fino al ${f}`, entre: (a, b) => `Dal ${a} al ${b}`, desde: (f) => `Dal ${f} in poi`,
    relativas: ["Dopo, più di 45 giorni prima dell'arrivo", "Da 45 a 30 giorni prima", "Da 29 a 20 giorni prima", "19 giorni prima o meno"],
    sub: (l, p, t) => [`Arrivo ${l}`, p && `${p} ${p === 1 ? "persona" : "persone"}`, `Totale ${t}`].filter(Boolean).join(" · "),
    pie: "Se l'operatore addebita meno, paghi solo quello e ti rimborsiamo il resto. Non paghi mai di più senza averlo autorizzato." },
};

const pesos = (n: number) => `$${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")} MXN`;

export interface DatosTabla { hoy: string; lang: string; llegada?: string; totalMxn?: number; personas?: number }
export interface FilaTabla { plazo: string; monto: string | null; pct: string | null }
export interface VistaTabla { gratis: string; despues: string; ver: string; titulo: string; sub: string | null; cuando: string; maximo: string; filas: FilaTabla[]; pie: string; cerrar: string }

const copy = (lang: string) => COPY[lang as CartLang] ?? COPY.en;
const langDe = (lang: string): CartLang => (lang in COPY ? (lang as CartLang) : "en");

export function filasTabla({ hoy, llegada, totalMxn, lang }: DatosTabla): FilaTabla[] {
  const c = copy(lang), l = langDe(lang);
  const fecha = (f: string) => shortDateIn(f, l);
  const libre = fechaSinCargo(hoy);
  const monto = (pct: number) => (totalMxn === undefined ? null : pesos((totalMxn * pct) / 100));
  let inicio = sumar(libre, 1);
  const cargos = TRAMOS.map((t, i) => {
    let plazo: string = c.relativas[i];
    if (llegada) {
      const fin = sumar(llegada, -t.dias);
      plazo = t.dias ? c.entre(fecha(inicio), fecha(fin)) : c.desde(fecha(inicio));
      inicio = sumar(fin, 1);
    }
    return { plazo, monto: llegada ? monto(t.pct) : null, pct: `${t.pct} %` };
  });
  return [{ plazo: c.hasta(fecha(libre)), monto: c.gratis, pct: null }, ...cargos];
}

/** Lo que pintan la ficha y el carrito. null = con fecha de llegada a menos de 60 días (no se vende así). */
export function vistaTabla(d: DatosTabla): VistaTabla | null {
  if (d.llegada && d.llegada < sumar(d.hoy, AVISO_MINIMO_DIAS)) return null;
  const c = copy(d.lang), l = langDe(d.lang);
  return {
    gratis: c.gratisHasta(shortDateIn(fechaSinCargo(d.hoy), l)), despues: c.despues, ver: c.ver, titulo: c.titulo,
    sub: d.llegada && d.totalMxn !== undefined ? c.sub(shortDateIn(d.llegada, l), d.personas, pesos(d.totalMxn)) : null,
    cuando: c.cuando, maximo: c.maximo, filas: filasTabla(d), pie: c.pie, cerrar: c.cerrar,
  };
}

/** La tabla en texto corrido: lo que el cliente acepta, el comprobante, el voucher y Mila. Sin punto final. */
export function textoTabla(v: VistaTabla): string {
  const filas = v.filas.map((f) => `${f.plazo}: ${[f.monto, f.pct && (f.monto ? `(${f.pct})` : f.pct)].filter(Boolean).join(" ")}`);
  return [...filas.map((f) => `${f}.`), v.pie.replace(/\.$/, "")].join(" ");
}

/** Nota de la política cuando aún no hay fecha de compra ni de llegada (voucher, Mila, casilla de la solicitud). */
export function notaTabla(lang: string): string {
  const c = copy(lang);
  const filas = TRAMOS.map((t, i) => `${c.relativas[i]}: ${t.pct} %.`);
  return [`${c.gratisHasta(NOTA_LIBRE[langDe(lang)])}.`, ...filas, c.pie].join(" ");
}
const NOTA_LIBRE: Record<CartLang, string> = {
  es: "quinto día hábil después de tu compra", en: "the fifth business day after your purchase", pt: "o quinto dia útil após a compra",
  fr: "cinquième jour ouvré après votre achat", de: "zum fünften Werktag nach deinem Kauf", it: "quinto giorno lavorativo dopo l'acquisto",
};

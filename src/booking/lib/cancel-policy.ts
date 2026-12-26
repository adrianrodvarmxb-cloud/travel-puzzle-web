/** Regla de cancelación que ve el cliente antes de confirmar (D3). Pura; se calcula en el servidor (INC-001). */
import { longDayIn, type CartLang } from "@/cart/lib/copy";
const DAY_MS = 24 * 3600 * 1000;

/** `utcDate` de FREETOUR («2026-11-06 06:00:00», sin zona) o ISO; NaN si no se entiende. */
export function parseUtc(value: string | null | undefined): number {
  if (!value) return NaN;
  const v = value.trim();
  return Date.parse(`${v.replace(" ", "T")}${/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? "" : "Z"}`);
}

const RULE = "Cancelación gratis con reembolso hasta 24 h antes del tour; después, sin reembolso.";

// REQ-934
export function cancelNotice(b: { paid: boolean; eventUtcDate: string | null }, now: Date): { summary: string; confirm: string | null } {
  if (!b.paid) return { summary: "Cancela para liberar tu lugar para otro viajero. No tiene costo.", confirm: null };
  const t = parseUtc(b.eventUtcDate);
  if (!Number.isFinite(t)) return { summary: RULE, confirm: RULE };
  return {
    summary: RULE,
    confirm: t - now.getTime() >= DAY_MS
      ? "Faltan más de 24 h: si cancelas ahora, el reembolso de lo pagado es automático."
      : "Faltan menos de 24 h: si cancelas ahora no hay reembolso.",
  };
}

const LIMITE: Record<string, (dia: string, hora: string) => string> = {
  es: (d, h) => `Tu límite: ${d}, ${h} (hora local).`,
  en: (d, h) => `Your deadline: ${d}, ${h} (local time).`,
  pt: (d, h) => `Seu limite: ${d}, ${h} (hora local).`,
  fr: (d, h) => `Votre date limite : ${d}, ${h} (heure locale).`,
  de: (d, h) => `Ihre Frist: ${d}, ${h} Uhr (Ortszeit).`,
  it: (d, h) => `Il tuo termine: ${d}, ${h} (ora locale).`,
};

/** Día y hora exactos hasta los que se cancela sin cargo, en hora local de la salida; sin hora de salida o sin plazo, null (no se inventa). */
// REQ-11835 (guía UX-99): el viajero no tiene que hacer la cuenta.
export function limiteSinCargo(fecha: string, hora: string | null | undefined, horas: number | null | undefined, lang: CartLang): string | null {
  const salida = /^([01]\d|2[0-3]):[0-5]\d$/.test(hora ?? "") ? Date.parse(`${fecha}T${hora}:00Z`) : NaN;
  if (!Number.isFinite(salida) || typeof horas !== "number" || !(horas > 0)) return null;
  const limite = new Date(salida - horas * 3600_000).toISOString();
  return (LIMITE[lang] ?? LIMITE.en)(longDayIn(limite.slice(0, 10), lang), limite.slice(11, 16));
}

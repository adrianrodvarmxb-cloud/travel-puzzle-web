/**
 * Las reglas que quitan notas (operador, aviso de precio, «Reserva bajo solicitud») reconocen el español: se deciden
 * sobre el renglón original y se aplican a su traducción, para que la ficha diga lo mismo en los 6 idiomas. Puro.
 */
import { withoutOperatorNotes, withoutPriceDisclaimerNotes } from "./operator";
import { withoutRequestNotes } from "./conditions-view";

const oraciones = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean);
const queda = (es: string) => withoutPriceDisclaimerNotes(withoutRequestNotes(withoutOperatorNotes([es]))).length > 0;

/** `es` y `traducidas` son los mismos renglones; si la traducción los partió distinto, va completa. */
// REQ-12431
export function notasEnIdioma(es: string[], traducidas: string[]): string[] {
  if (es.length !== traducidas.length) return traducidas;
  return es.flatMap((linea, i) => {
    if (!queda(linea)) return [];
    const a = oraciones(linea), b = oraciones(traducidas[i]);
    return [a.length === b.length ? b.filter((_, n) => queda(a[n])).join(" ") : traducidas[i]];
  }).filter(Boolean);
}

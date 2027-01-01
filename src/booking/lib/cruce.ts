// REQ-12447: dos reservas de la misma persona a la misma hora. Puro: sin I/O.
import { salidaFin } from "@/agente/lib/conversacion";
import type { ReservaLang } from "./reserva-extras";

export interface Horario { eventUtcDate: string | null; duration: string | null | undefined }

export function seCruzan(a: Horario, b: Horario): boolean {
  const x = salidaFin(a.eventUtcDate, a.duration), y = salidaFin(b.eventUtcDate, b.duration);
  return !!x && !!y && x.salida < y.fin && y.salida < x.fin;
}

export const CRUCE_COPY: Record<ReservaLang, string> = {
  es: "Ojo: tienes otra reserva que se encima con este horario. Cancela o cambia la que no vayas a usar.",
  en: "Heads up: you have another booking that overlaps with this time. Please cancel or change the one you won't use.",
  pt: "Atenção: você tem outra reserva neste mesmo horário. Cancele ou altere a que não vai usar.",
  fr: "Attention : vous avez une autre réservation au même horaire. Annulez ou modifiez celle que vous n'utiliserez pas.",
  de: "Achtung: Du hast eine weitere Buchung zur selben Zeit. Bitte storniere oder ändere die, die du nicht nutzt.",
  it: "Attenzione: hai un'altra prenotazione nello stesso orario. Annulla o modifica quella che non userai.",
};

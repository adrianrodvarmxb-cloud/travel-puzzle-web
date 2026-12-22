/** REQ-11788 · Elegir horario y reservar con un botón en el calendario de la ficha (UX-02; Civitatis: hora y «Reservar»). Puro. */
import { LO_QUIERO, SIGUE_PERSONAS } from "@/ficha/lib/lo-quiero";
import type { FichaLang } from "@/ficha/lib/model";

export interface CalendarSlot { id: number; language: string; date: string }

/** El horario elegido del día a la vista; si el día tiene uno solo, ese. */
// REQ-11788
export function eligeSlot<T extends CalendarSlot>(slots: T[], chosenId: number | null): T | null {
  return slots.find((s) => s.id === chosenId) ?? (slots.length === 1 ? slots[0] : null);
}

// REQ-11788
export function slotHref(slot: CalendarSlot, { date, time, tourId }: { date: string; time: string; tourId: string }): string {
  const q = encodeURIComponent;
  return `/events/${slot.id}?language=${q(slot.language)}&date=${q(date)}&time=${q(time)}&tour=${q(tourId)}`;
}

const FALTA: Record<FichaLang, string> = {
  es: "Elige un horario para continuar.",
  en: "Choose a time to continue.",
  pt: "Escolha um horário para continuar.",
  fr: "Choisissez un horaire pour continuer.",
  de: "Wählen Sie eine Uhrzeit, um fortzufahren.",
  it: "Scegli un orario per continuare.",
};
// REQ-11788
export function slotCopy(lang: string) {
  const l = (lang in FALTA ? lang : "en") as FichaLang;
  return { cta: LO_QUIERO[l], sigue: SIGUE_PERSONAS[l], falta: FALTA[l] };
}

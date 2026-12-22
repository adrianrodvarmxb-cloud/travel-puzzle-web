/** REQ-11788 · Elegir horario y reservar con un botón en el calendario de la ficha (UX-02; Civitatis: hora y «Reservar»). Puro. */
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

const COPY: Record<string, { cta: string; falta: string }> = {
  es: { cta: "Reservar", falta: "Elige un horario para continuar." },
  en: { cta: "Book", falta: "Choose a time to continue." },
  pt: { cta: "Reservar", falta: "Escolha um horário para continuar." },
  fr: { cta: "Réserver", falta: "Choisissez un horaire pour continuer." },
  de: { cta: "Buchen", falta: "Wählen Sie eine Uhrzeit, um fortzufahren." },
  it: { cta: "Prenota", falta: "Scegli un orario per continuare." },
};
export const slotCopy = (lang: string) => COPY[lang] ?? COPY.en;

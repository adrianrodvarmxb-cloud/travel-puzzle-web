/** REQ-11927: un fallo al pedir las fechas no es «no hay lugares». Un 404 sí significa que no hay eventos. */
export type CalendarState = "loading" | "error" | "empty" | "events";

export function calendarState(s: { isLoading: boolean; error: unknown; count: number }): CalendarState {
  if (s.isLoading) return "loading";
  if (s.count > 0) return "events";
  return s.error && (s.error as { status?: number }).status !== 404 ? "error" : "empty";
}

/** REQ-11051: ventana diaria del catálogo de Big Bus (antes un solo tick a las 12:20 UTC, sin reintento ni aviso). */
export const BIGBUS_HORA_UTC = 12;
export const BIGBUS_MINUTOS = [20, 30, 40, 50] as const;

// REQ-11051
export function enVentanaBigBus(now: Date): boolean {
  return now.getUTCHours() === BIGBUS_HORA_UTC && (BIGBUS_MINUTOS as readonly number[]).includes(now.getUTCMinutes());
}

/** Corre mientras no haya salido bien hoy; el último minuto de la ventana es el que avisa al PO si falla. */
// REQ-11051
export function planBigBus({ now, okHoy }: { now: Date; okHoy: boolean }): { correr: boolean; ultimo: boolean } {
  if (okHoy) return { correr: false, ultimo: false };
  return { correr: true, ultimo: now.getUTCMinutes() >= BIGBUS_MINUTOS[BIGBUS_MINUTOS.length - 1] };
}

/** «Se conservó el anterior» cuenta como corrida hecha, pero el PO se tiene que enterar. */
// REQ-11915
export function avisoCatalogo(r: { status: string; message?: string; reason?: string }, ultimo: boolean): { asunto: string; texto: string } | null {
  if (r.status === "kept") return { asunto: "Big Bus: el catálogo no se actualizó", texto: `${r.reason}. El sitio sigue con el catálogo anterior.` };
  if (r.status === "error" && ultimo) return { asunto: "Falló el catálogo diario de Big Bus", texto: `Los 4 intentos de hoy (12:20 a 12:50 UTC) fallaron: ${r.message}. El sitio sigue con el catálogo anterior.` };
  return null;
}

export const bigbusOkKey = (now: Date) => `bigbus:ok:${now.toISOString().slice(0, 10)}`;

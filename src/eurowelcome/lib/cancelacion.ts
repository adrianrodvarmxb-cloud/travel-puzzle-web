/**
 * REQ-12458 · Penalidad de cancelación de los circuitos de Eurowelcome (menos de 5 habitaciones), según la política que
 * publica su API. null = su política no lo dice: se consulta, nunca se supone gratis. Puro.
 */
const HORA = 3_600_000;
// shortcut: la salida cuenta desde las 00:00 UTC (hora del Reino Unido en invierno); afinar si el acuerdo fija otra.
const horasAntes = (salida: string, ahora: Date) => (Date.parse(`${salida}T00:00:00Z`) - ahora.getTime()) / HORA;

// REQ-12458
export function penalidadCircuito({ salida, ahora, habitaciones, politica }: { salida: string; ahora: Date; habitaciones: number; politica: string[] }): 25 | 60 | 100 | null {
  const texto = politica.join(" ");
  if (habitaciones >= 5 || !["25%", "60%", "100%"].every((pct) => texto.replace(/\s+%/g, "%").includes(pct))) return null;
  const horas = horasAntes(salida, ahora);
  if (horas < 48) return 100;
  const dias = Math.floor(horas / 24);
  return dias <= 10 ? 60 : dias <= 28 ? 25 : null;
}

// REQ-12458
export const puedeCancelarPorApi = (salida: string, ahora: Date): boolean => horasAntes(salida, ahora) >= 48;

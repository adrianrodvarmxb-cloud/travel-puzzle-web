/**
 * REQ-12459 · Hasta cuándo pagarle al proveedor: `diasAntes` de la salida, o 24 h desde la reserva si ya no alcanza.
 * Sirve para cualquier proveedor con API; Eurowelcome usa 35 (decisión del PO, 30-12-2026). Puro.
 */
const DIA = 24 * 3_600_000;

// REQ-12459
export function fechaLimitePago({ salida, reservada, diasAntes }: { salida: string; reservada: Date; diasAntes: number }): Date | null {
  const inicio = /^\d{4}-\d{2}-\d{2}$/.test(salida) ? Date.parse(`${salida}T00:00:00Z`) : NaN;
  if (!Number.isFinite(inicio)) return null;
  return new Date(Math.max(inicio - diasAntes * DIA, reservada.getTime() + DIA));
}

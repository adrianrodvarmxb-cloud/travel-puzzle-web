/**
 * REQ-11533: cuadre de la prueba de carga de reservas y cobros en staging. Cruza lo que vio el cliente, lo que el
 * proveedor (simulado) registró y lo que quedó en la base. Lógica pura.
 */
export type ResultadoReserva = { status: number; ref: string | null; conPago: boolean; ms: number };
export type LadoProveedor = { reservasProveedor: string[]; anuladas: string[]; pagosProveedor: string[] };

// REQ-11533
export function cuadrarReservas(resultados: readonly ResultadoReserva[], proveedor: LadoProveedor, enBase: readonly string[]) {
  const base = new Set(enBase), anuladas = new Set(proveedor.anuladas);
  const confirmadas = resultados.filter((r) => r.status === 200 && r.ref);
  const problemas: string[] = [];
  for (const r of confirmadas) if (!base.has(r.ref!)) problemas.push(`confirmada al cliente sin registro en la base: ${r.ref}`);
  const vistas = new Set(confirmadas.map((r) => r.ref));
  for (const ref of proveedor.reservasProveedor) if (!base.has(ref) && !anuladas.has(ref) && !vistas.has(ref)) problemas.push(`reserva huérfana en el proveedor: ${ref}`);
  const pagos = new Map<string, number>();
  for (const ref of proveedor.pagosProveedor) pagos.set(ref, (pagos.get(ref) ?? 0) + 1);
  for (const [ref, k] of pagos) if (k > 1) problemas.push(`más de un enlace de pago: ${ref}`);
  return {
    problemas: [...new Set(problemas)],
    confirmadas: confirmadas.length,
    rechazadas: resultados.filter((r) => r.status >= 400 && r.status < 500).length,
    errores: resultados.filter((r) => r.status === 0 || r.status >= 500).length,
  };
}

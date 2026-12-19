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

export type CompraTangol = { paymentId: string | null; abandono: boolean };
export type FilaTangol = { paymentId: string; ref: string; paymentIntent: string | null; paymentStatus: string; bookingStatus: string | null };

/**
 * REQ-11652: cuadre de la carga de Tangol en staging (retención de Stripe → aviso firmado, a veces repetido →
 * MakeBooking → captura). Ninguna solicitud llama dos veces a MakeBooking ni se captura dos veces; quien pagó queda
 * confirmada y capturada o en revisión sin cobrar; quien abandonó no reserva. Lógica pura.
 */
// REQ-11652
export function cuadrarTangol(compras: readonly CompraTangol[], prov: { makeBooking: Record<string, number>; capturas: readonly string[] }, filas: readonly FilaTangol[]) {
  const problemas: string[] = [];
  for (const [ref, k] of Object.entries(prov.makeBooking)) if (k > 1) problemas.push(`MakeBooking repetido: ${ref} (${k})`);
  const capturas = new Map<string, number>();
  for (const pi of prov.capturas) capturas.set(pi, (capturas.get(pi) ?? 0) + 1);
  for (const [pi, k] of capturas) if (k > 1) problemas.push(`captura repetida: ${pi}`);
  const porPago = new Map(filas.map((f) => [f.paymentId, f]));
  let enRevision = 0, cobroManual = 0;
  for (const c of compras) {
    const f = c.paymentId ? porPago.get(c.paymentId) : undefined;
    if (!f) continue;
    const reservada = (prov.makeBooking[f.ref] ?? 0) > 0;
    const capturada = !!f.paymentIntent && capturas.has(f.paymentIntent);
    if (c.abandono) { if (reservada) problemas.push(`reserva en Tangol sin pago: ${f.ref}`); continue; }
    if (f.bookingStatus === "PENDING_REVIEW") { enRevision++; if (capturada) problemas.push(`captura sin reserva confirmada: ${f.ref}`); continue; }
    // Tangol confirmó y Stripe no capturó tras sus reintentos: el PO recibe el aviso y cobra desde el gestor.
    if (f.bookingStatus === "CONFIRM_FAILED") { cobroManual++; if (capturada) problemas.push(`CONFIRM_FAILED con captura: ${f.ref}`); continue; }
    if (f.bookingStatus !== "CONFIRMED") { problemas.push(`pagó sin reserva confirmada ni en revisión: ${f.ref} (${f.paymentStatus})`); continue; }
    if (!capturada) problemas.push(`confirmada en Tangol sin captura: ${f.ref}`);
  }
  return { problemas, capturadas: capturas.size, enRevision, cobroManual, confirmadas: filas.filter((f) => f.bookingStatus === "CONFIRMED").length };
}

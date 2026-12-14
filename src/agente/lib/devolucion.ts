/**
 * REQ-11212 / REQ-11213 (PO, 11-12-2026 00:00 y 00:05 CDMX): «no se puede devolver nada hasta que el proveedor lo devuelva
 * según los términos y condiciones acordados con cada proveedor» y «la regla que aplica para todos: no se devuelve dinero de
 * reembolso hasta que el proveedor lo devuelva, y solo lo que devuelva». Mila debe ver todo. Puro (sin base ni Stripe).
 *
 * Etapas del dinero de una reserva:
 * - sin_pago: no hay cobro (liga pendiente o vencida).
 * - retencion: autorización en la tarjeta, sin captura; el dinero nunca entró a la cuenta de Travel Puzzle.
 * - cobrado: capturado; el proveedor aún no recibe su pago (p. ej. se le paga por transferencia días antes del viaje).
 * - pagado_al_proveedor: el PO ya le pagó al proveedor (tarjeta al reservar o transferencia hecha).
 * - devolucion_pedida: se canceló y se le pidió al proveedor la devolución según sus términos.
 * - devuelto: el proveedor devolvió (o dejó de cobrar) un monto; solo ese monto se puede reembolsar al cliente.
 * - sin_devolucion: el proveedor no devuelve nada según sus términos.
 * - reembolsado: ya se le reembolsó al cliente lo que devolvió el proveedor.
 */

export const ESTADOS_PROVEEDOR = ["sin_pagar", "pagado", "devolucion_pedida", "devuelto", "sin_devolucion"] as const;
export type EstadoProveedor = (typeof ESTADOS_PROVEEDOR)[number];

/** Una fila de "ProviderSettlement" (una por solicitud). Sin fila = sin_pagar. */
export interface Liquidacion {
  estado: EstadoProveedor;
  pagadoEn: string | null;
  devolucionPedidaEn: string | null;
  devueltoCentavos: number | null;
  devueltoEn: string | null;
  reembolsadoCentavos: number;
  nota: string;
}
export const SIN_LIQUIDACION: Liquidacion = { estado: "sin_pagar", pagadoEn: null, devolucionPedidaEn: null, devueltoCentavos: null, devueltoEn: null, reembolsadoCentavos: 0, nota: "" };

export interface PagoDinero { id: string; status: string; amountCentavos: number; paymentIntent: string | null }

export type Etapa = "sin_pago" | "retencion" | "cobrado" | "pagado_al_proveedor" | "devolucion_pedida" | "devuelto" | "sin_devolucion" | "reembolsado";

const cobradoDe = (pagos: PagoDinero[]) => pagos.filter((p) => p.status === "paid" || p.status === "refunded").reduce((a, p) => a + p.amountCentavos, 0);

// REQ-11212
export function etapaDinero(pagos: PagoDinero[], liq: Liquidacion | null): Etapa {
  const l = liq ?? SIN_LIQUIDACION;
  const cobrado = cobradoDe(pagos);
  if (l.estado === "devuelto") return l.devueltoCentavos !== null && l.reembolsadoCentavos >= Math.min(l.devueltoCentavos, cobrado) ? "reembolsado" : "devuelto";
  if (l.estado === "sin_devolucion") return "sin_devolucion";
  if (l.estado === "devolucion_pedida") return "devolucion_pedida";
  if (cobrado > 0) return l.estado === "pagado" ? "pagado_al_proveedor" : "cobrado";
  if (pagos.some((p) => p.status === "held")) return "retencion";
  return "sin_pago";
}

/** Lo que Mila le puede decir al titular de cada etapa (sin montos internos ni netos del proveedor). */
export const TEXTO_ETAPA: Record<Etapa, string> = {
  sin_pago: "Sin cobro.",
  retencion: "Tarjeta retenida, sin cargo: el dinero no se ha cobrado.",
  cobrado: "Cobrado.",
  pagado_al_proveedor: "Cobrado; el operador ya recibió su pago.",
  // REQ-11404: dentro del plazo sin cargo se reembolsa el total pagado en pesos (PO, 13-12-2026, opción A).
  devolucion_pedida: "Cancelada; le pedimos al operador la devolución según sus términos. El reembolso sale en cuanto el operador la regrese: si cancelaste dentro del plazo sin cargo, es el total de lo que pagaste, en pesos; si no, el monto que regrese el operador.",
  devuelto: "El operador ya regresó la devolución; el reembolso está en proceso.",
  sin_devolucion: "Según los términos del operador, esta cancelación no tiene devolución.",
  reembolsado: "Reembolsado al mismo medio de pago.",
};

export type PlanReembolso =
  | { ok: true; centavos: number; partes: { pago: PagoDinero; centavos: number; completo: boolean }[] }
  | { ok: false; code: "sin_devolucion" | "ya_reembolsado" | "sin_cobro"; motivo: string };

/**
 * REQ-11404 (PO, 13-12-2026 20:21 UTC, opción A «Todo lo que pagó, en pesos»): excepción acotada a REQ-11213. Si la
 * cancelación fue dentro del plazo sin cargo del proveedor, el tope es el total cobrado en MXN aunque el proveedor
 * devuelva un poco menos (tipo de cambio o el 3 %). El momento no cambia: solo después de que el proveedor devolvió.
 */
export interface OpcionesReembolso { totalEnPlazo?: boolean }

// REQ-11213: el reembolso al cliente nunca pasa de lo que devolvió el proveedor (ni de lo cobrado, menos lo ya reembolsado).
// REQ-11404: con `totalEnPlazo` (casilla del PO), el tope es lo cobrado.
export function decidirReembolso(pagos: PagoDinero[], liq: Liquidacion | null, o: OpcionesReembolso = {}): PlanReembolso {
  const l = liq ?? SIN_LIQUIDACION;
  if (l.estado !== "devuelto" || l.devueltoCentavos === null || l.devueltoCentavos <= 0) {
    return { ok: false, code: "sin_devolucion", motivo: "El proveedor todavía no devuelve nada: el reembolso sale solo cuando lo devuelva, y solo por ese monto." };
  }
  const cobrados = pagos.filter((p) => p.status === "paid" && p.paymentIntent);
  if (!cobrados.length) return { ok: false, code: "sin_cobro", motivo: "No hay un pago cobrado que reembolsar." };
  const tope = o.totalEnPlazo === true ? cobradoDe(pagos) : Math.min(l.devueltoCentavos, cobradoDe(pagos)); // REQ-11404
  const yaTodo = o.totalEnPlazo === true ? "Ya se reembolsó el total cobrado." : "Ya se reembolsó todo lo que devolvió el proveedor.";
  let resta = tope - l.reembolsadoCentavos;
  if (resta <= 0) return { ok: false, code: "ya_reembolsado", motivo: yaTodo };
  // Lo ya reembolsado se descuenta de los pagos en el mismo orden en que se reembolsan.
  let previo = l.reembolsadoCentavos;
  const partes: { pago: PagoDinero; centavos: number; completo: boolean }[] = [];
  for (const pago of cobrados) {
    const usado = Math.min(previo, pago.amountCentavos);
    previo -= usado;
    const libre = pago.amountCentavos - usado;
    if (libre <= 0 || resta <= 0) continue;
    const c = Math.min(libre, resta);
    partes.push({ pago, centavos: c, completo: usado + c === pago.amountCentavos });
    resta -= c;
  }
  const centavos = partes.reduce((a, p) => a + p.centavos, 0);
  return centavos > 0 ? { ok: true, centavos, partes } : { ok: false, code: "ya_reembolsado", motivo: yaTodo };
}

/**
 * REQ-11404: sugerencia para la casilla del PO. Una reserva por API (OctoBooking: Tangol, Big Bus) solo llega a
 * «CANCELLED» por la cancelación con el operador, que solo se hace dentro de su plazo (`tangolCancelWindow`; Big Bus,
 * `cancellable`). Sin ese dato (bajo solicitud o cancelación a mano) no se supone nada: decide el PO.
 */
// REQ-11404
export function enPlazoSugerido(reservaApi: { provider: string; status: string } | null | undefined): boolean {
  return String(reservaApi?.status ?? "").toUpperCase() === "CANCELLED";
}

export type AccionProveedor = { accion: "pagado" | "sin_pagar" | "devolucion_pedida" | "sin_devolucion"; nota?: string } | { accion: "devuelto"; centavos: number; nota?: string };

// REQ-11212: lo que el PO marca en el gestor. Un monto devuelto nunca puede pasar de lo cobrado al cliente.
export function aplicarAccionProveedor(liq: Liquidacion | null, a: AccionProveedor, cobradoCentavos: number, ahora: Date): { ok: true; liq: Liquidacion } | { ok: false; motivo: string } {
  const l = { ...(liq ?? SIN_LIQUIDACION) };
  const t = ahora.toISOString();
  const nota = a.nota?.trim() ? `${l.nota ? `${l.nota}\n` : ""}[${t.slice(0, 16)}Z] ${a.nota.trim().slice(0, 500)}` : l.nota;
  if (l.reembolsadoCentavos > 0 && a.accion !== "devuelto") return { ok: false, motivo: "Ya hay un reembolso hecho; solo se puede corregir el monto devuelto." };
  switch (a.accion) {
    case "pagado": return { ok: true, liq: { ...l, estado: "pagado", pagadoEn: l.pagadoEn ?? t, nota } };
    case "sin_pagar": return { ok: true, liq: { ...l, estado: "sin_pagar", pagadoEn: null, nota } };
    case "devolucion_pedida": return { ok: true, liq: { ...l, estado: "devolucion_pedida", devolucionPedidaEn: l.devolucionPedidaEn ?? t, nota } };
    case "sin_devolucion": return { ok: true, liq: { ...l, estado: "sin_devolucion", devueltoCentavos: 0, devueltoEn: t, nota } };
    case "devuelto": {
      if (!Number.isInteger(a.centavos) || a.centavos <= 0) return { ok: false, motivo: "Escribe el monto que devolvió el proveedor." };
      if (a.centavos > cobradoCentavos) return { ok: false, motivo: "El monto devuelto no puede ser mayor que lo que se le cobró al cliente." };
      if (a.centavos < l.reembolsadoCentavos) return { ok: false, motivo: "Ya se reembolsó más que ese monto." };
      return { ok: true, liq: { ...l, estado: "devuelto", devueltoCentavos: a.centavos, devueltoEn: t, nota } };
    }
  }
}

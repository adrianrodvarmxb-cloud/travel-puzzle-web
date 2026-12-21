/** REQ-11701 (dictamen 21-12-2026, condiciones 3 y 4): textos literales de los correos del cobro por pieza. */
const mxn = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface DatosAntesDelCobro {
  prestador: string; servicio: string; fecha: string; montoMxn: number; ultimos4: string;
  autorizadaEl: string; folio: string; politica: string; urlReserva: string;
}

// REQ-11701
export function correoAntesDelCobro(d: DatosAntesDelCobro): { asunto: string; texto: string } {
  return {
    asunto: `${d.prestador} confirmó ${d.servicio}: vamos a cobrar $${mxn(d.montoMxn)} MXN`,
    texto: `${d.prestador} confirmó tu lugar en ${d.servicio}, ${d.fecha}. Haremos el cargo de $${mxn(d.montoMxn)} MXN a tu tarjeta •••• ${d.ultimos4}, como lo autorizaste el ${d.autorizadaEl} en tu viaje ${d.folio}. Tu lugar queda firme cuando pase el cargo; te enviaremos el comprobante. Cancelación: ${d.politica}. ¿Algo no está bien? Ver mi reserva: ${d.urlReserva}`,
  };
}

// REQ-11701
export function correoCargoNoAutorizado(d: { servicio: string; montoMxn: number; limite: string; urlPago: string }): { asunto: string; texto: string } {
  return {
    asunto: `Tu banco no autorizó el cargo por ${d.servicio}`,
    texto: `Tu banco no autorizó el cargo de $${mxn(d.montoMxn)} MXN por ${d.servicio}. No se cobró nada. Para conservar tu lugar, paga aquí antes del ${d.limite}: ${d.urlPago}. Los demás servicios de tu viaje siguen igual.`,
  };
}

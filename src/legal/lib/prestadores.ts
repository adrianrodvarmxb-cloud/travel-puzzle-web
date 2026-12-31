/**
 * REQ-11216 · Condiciones de cada prestador dentro de «Prestadores de servicios» (/terminos). Puro.
 *
 * Regla del PO (11-12-2026): esta lista se actualiza cada vez que se suma un proveedor y cada vez que se firma
 * un acuerdo, siguiendo las recomendaciones del abogado. Como los referentes (Viator, GetYourGuide, Civitatis,
 * Booking), los T&C describen las condiciones por tipo de prestador y NO nombran al operador: su nombre va en
 * la ficha y en la confirmación (§C del dictamen; cláusulas 1.3 y 7.3 del acuerdo con Tangol; regla de marca
 * de FREETOUR). El test exige una entrada para cada proveedor que entra al catálogo tras su bandera.
 */

export interface CondicionPrestador {
  /** `Proveedor.id` (o ids) a los que aplica. Interno: nunca se publica. */
  providerIds: readonly string[];
  /** De dónde salen las condiciones (acuerdo firmado, términos públicos, expediente). Interno. */
  fuente: string;
  /** Texto público, sin el nombre del operador. */
  texto: string;
}

// REQ-11216
export const CONDICIONES_PRESTADORES: readonly CondicionPrestador[] = [
  {
    providerIds: ["freetour"],
    fuente: "Términos públicos del proveedor (§8, §9.1, §11, §12; términos de afiliados §1.2, §1.4), su expediente en knowledge/proveedores y la regla de marca del PO del 10-12-2026.",
    texto: "Tours a propina de guías locales de una plataforma internacional de tours a propina: la reservación no tiene costo y se puede cancelar sin costo hasta antes del inicio; la propina es voluntaria y se entrega directamente al guía al terminar. Cuando por el tamaño del grupo o por el tipo de tour la ficha indique un precio, el pago se hace en euros en la página de pago del prestador y no lo cobra Travel Puzzle; el importe en pesos que se muestra es aproximado y el banco puede cobrar comisiones. Esos tours se cancelan sin costo y con reembolso hasta 24 horas antes del inicio; después no hay reembolso. Si el guía rechaza o cancela la reservación, el reembolso es automático. En algunos destinos el pago se hace en el punto de encuentro, y la ficha lo indica. La persona que reserva debe ser mayor de edad.",
  },
  {
    providerIds: ["tangol", "tangol-partidos"],
    fuente: "Acuerdo de intermediación v4.1 firmado por ambas partes el 9-12-2026 (cláusulas 1.3, 1.5, 4.2, 5.1, 5.2, 5.3, 5.4, 6.2 y 6.3; págs. 3 a 5 del ejemplar firmado en legal/firmados), revisado por el abogado (19-11-2026); expediente tangol-expediente-2026-11-15 §4.",
    texto: "Tours, traslados y entradas de un operador receptivo en Sudamérica y México: cuando el pago se hace en Travel Puzzle, se cobra en pesos mexicanos (inciso b). La ficha, la confirmación y el comprobante indican quién opera en destino, con su teléfono de emergencias 24 h y su WhatsApp de asistencia. Si la reserva no se confirma, no se hace ningún cargo y, si había una retención en la tarjeta, se libera de inmediato. Se cancela sin costo hasta 24 horas antes del servicio, salvo que la ficha indique otro plazo; si un servicio tuviera dos plazos distintos, se aplica el más estricto. Fuera de ese plazo, o si el cliente no se presenta (no-show), aplican los cargos que la ficha haya informado al reservar. Si el operador cancela un servicio confirmado por causas que le son imputables, se reembolsa el 100 % de lo pagado. Si suspende el servicio por clima o fuerza mayor, se avisa de inmediato y se ofrece reprogramar; si EL CLIENTE no lo acepta, se reembolsa lo no prestado, salvo gastos de terceros que la ficha haya informado antes de la compra. Si un paquete incluye vuelos, el boleto queda sujeto a las condiciones de la aerolínea, y lo que la aerolínea o el operador devuelvan se traslada íntegro al cliente. Las reclamaciones por lo ocurrido en destino se presentan por escrito, de preferencia dentro de los 14 días posteriores al servicio, sin perjuicio de los plazos de la Ley Federal de Protección al Consumidor. Los reembolsos se hacen por el mismo medio de pago usado en la compra.",
  },
  {
    providerIds: ["fantastica-china"],
    fuente: "Acuerdo de intermediación v6 firmado (Parte B 15-12-2026, Parte A 16-12-2026; legal/firmados): cláusulas 1.3, 4.1, 4.2, 4.4, 4.7, 5.3 y 10.3 y Anexo 5 (plazos de reembolso: 4.7 y 10.3; REQ-12456). Pendiente la revisión del abogado (REQ-11216: se ajusta a su recomendación).",
    texto: "Circuitos y paquetes de un operador receptivo en Asia: se venden como paquete, por lo que no hay reembolso por servicios no utilizados por decisión del cliente. En los circuitos regulares, la cancelación no tiene cargo con más de 45 días de anticipación a la llegada (salvo que la reserva ya se haya pagado al operador por una fecha límite anterior, en cuyo caso el cargo depende de lo que no se pueda recuperar); entre 30 y 45 días el cargo es del 10 %, entre 17 y 29 días del 20 %, entre 11 y 16 días del 30 %, entre 3 y 10 días del 50 %, y dentro de las 48 horas previas a la llegada o por no presentarse no hay reembolso. En los circuitos privados de lujo, los gastos de cancelación y modificación se fijan caso por caso y se informan por escrito antes de confirmar la reserva. Los vuelos y trenes incluidos quedan sujetos a las condiciones de la aerolínea o del transportista, y lo que estos devuelvan se traslada íntegro al cliente. Si el operador cancela un servicio confirmado por causas que le son imputables, se reembolsa el 100 % de lo pagado por ese servicio. Si un servicio no se puede prestar por fuerza mayor, primero se ofrece una alternativa de igual o mejor nivel; si no la hay o el cliente no la acepta, se reembolsa lo no prestado, salvo los gastos no recuperables que se hayan informado en la confirmación. Las reclamaciones se presentan por escrito dentro de los 14 días posteriores al regreso, sin perjuicio de los plazos de la Ley Federal de Protección al Consumidor. Los reembolsos de este operador se reciben en un máximo de 45 días naturales desde la cancelación, o de 15 si quien cancela es el operador. Los reembolsos se hacen por el mismo medio de pago usado en la compra.",
  },
];

// REQ-11216
export function prestadorCubierto(providerId: string): boolean {
  return CONDICIONES_PRESTADORES.some((c) => c.providerIds.includes(providerId));
}

/** Bloque para /terminos (formato de LegalDocument: párrafo e incisos «- »). */
// REQ-11216
export function bloqueCondicionesPrestadores(): string {
  return [
    "Condiciones particulares de los prestadores con los que trabaja hoy Travel Puzzle (el nombre del operador está en la ficha y la confirmación de cada servicio):",
    ...CONDICIONES_PRESTADORES.map((c) => `- ${c.texto}`),
  ].join("\n");
}

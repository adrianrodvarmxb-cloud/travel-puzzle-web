/**
 * REQ-11465 (PO, 16 dic 2026: «revisa en cada proveedor el encabezado de cancelación, verifica en cada uno si aplica o
 * no»). La etiqueta de cancelación junto al precio solo dice «gratis hasta X» cuando el acuerdo del proveedor lo
 * respalda, con su plazo. Aquí viven los datos del acuerdo que no caben en los tramos del import, cada uno con su
 * fuente (cláusula del acuerdo o expediente). Puro, sin I/O.
 */

/**
 * Colchón del acuerdo: el tramo sin cargo cierra para el cliente antes que para Travel Puzzle (acuerdos con esa
 * cláusula). Se suma al plazo sin cargo del import, que guarda el plazo tal como lo da el proveedor.
 */
// REQ-11465
export const COLCHON_CANCELACION_HORAS: Readonly<Record<string, { horas: number; fuente: string }>> = {
  "ag-exe": { horas: 24, fuente: "Acuerdo Exotic Escapes v5.1, cl. 4.3: «cada tramo cierra para el cliente al menos 24 horas antes»" },
  "ag-iwp": { horas: 24, fuente: "Acuerdo Inca World v1, cl. 4.2: el plazo sin cargo «vence al menos 24 horas antes que el de la Parte B»" },
  "ag-tas": { horas: 24, fuente: "Acuerdo Turismo Asiático v1, cl. 4.3 (colchón de 24 h)" },
};

/**
 * Experiencias donde el «sin cargo» depende de lo que incluya la reserva (vuelos o entradas ya emitidos, caso por caso,
 * festivos o fuera de la política del proveedor): junto al precio va «Ver política de cancelación», nunca «gratis».
 * Clave: id del viaje (`idFor(iniciales, ref)`).
 */
const VUELOS_EXOTIC = "Acuerdo Exotic Escapes v5.1, cl. 4.1: vuelos internos con cargo desde 60 días (USD 35 / USD 55 / 100 %)";
const FESTIVOS_EXOTIC = "Expediente Exotic §4: en Navidad, Año Nuevo y festivos las condiciones pueden variar";
const GRAN_LUJO = "Acuerdo Fantástica China v6, cl. 4.1 (Gran Lujo): «no se fijan… porcentajes predeterminados… caso por caso»";
const MACHU_PICCHU = "Acuerdo Inca World v1, cl. 4.1 (T&C 8): sin penalidad «salvo los servicios ya emitidos… o no reembolsables» (entradas a Machu Picchu y tren)";
const FUERA_ANEXO_EXTIME = "Acuerdo Extime v5, cl. 4.1: PBT y PBT10 «salen del Anexo 1»";

// REQ-11465
export const CANCELACION_VER_POLITICA: Readonly<Record<string, string>> = {
  "ext-pbt": FUERA_ANEXO_EXTIME, "ext-pbt10": FUERA_ANEXO_EXTIME,
  "exe-tob9": VUELOS_EXOTIC, "exe-tok10": VUELOS_EXOTIC, "exe-nor9": VUELOS_EXOTIC, "exe-raj10": VUELOS_EXOTIC,
  "exe-rjb12": VUELOS_EXOTIC, "exe-rkb12": VUELOS_EXOTIC, "exe-muj8": VUELOS_EXOTIC,
  "exe-holi27": FESTIVOS_EXOTIC, "exe-diw26": FESTIVOS_EXOTIC,
  ...Object.fromEntries(Array.from({ length: 9 }, (_, k) => [`fch-fch-l0${k + 1}`, GRAN_LUJO])),
  "iwp-mp-01": MACHU_PICCHU, "iwp-mp-02": MACHU_PICCHU, "iwp-mp-03": MACHU_PICCHU,
  "iwp-prog-iwp-01": MACHU_PICCHU, "iwp-prog-iwp-02": MACHU_PICCHU, "iwp-prog-iwp-04": MACHU_PICCHU,
};

/** REQ-11871: el importe de cancelación se fija por escrito en cada confirmación (v6, cl. 4.1 y Anexo 5): hay que pedírselo. */
export const pideCancelacionPorReserva = (tripId: string | null | undefined): boolean => CANCELACION_VER_POLITICA[tripId ?? ""] === GRAN_LUJO;

/** Tramos corregidos cuando el import trae una tabla que ya no rige. */
// REQ-11465
export const CANCELACION_TRAMOS_CORREGIDOS: Readonly<Record<string, { tiers: { daysBefore: number; refundPct: number }[]; fuente: string }>> = {
  "exe-sri8": { tiers: [{ daysBefore: 29, refundPct: 100 }, { daysBefore: 21, refundPct: 75 }, { daysBefore: 14, refundPct: 50 }, { daysBefore: 7, refundPct: 25 }, { daysBefore: 0, refundPct: 0 }],
    fuente: "Acuerdo Exotic v5.1, cl. 4.1: Sri Lanka igual que India (Priya, 19 nov)" },
};

/**
 * Política del acuerdo que reemplaza a la del import cuando el import quedó viejo. Big Bus: el import dice «none»
 * (No reembolsable) y el proveedor dio reembolso total hasta 24 h; el PO eligió «Gratis hasta 24 h» (tarjeta del
 * 16-12-2026 20:58 UTC).
 */
// REQ-11465
export const POLITICA_POR_AGENCIA: Readonly<Record<string, { type: "standard"; fuente: string }>> = {
  "ag-bbt": { type: "standard", fuente: "Expediente Big Bus §4 (Tony, 4 dic 2026): «reembolso total hasta 24 horas»; acuerdo v3, cl. 4.1; PO 16-12-2026" },
  // Id real de la agencia Big Bus en producción (registro de publicacion.ts); «ag-bbt» solo existe en el archivo de carga.
  cmw1i6ny60000psp7qpewtc21: { type: "standard", fuente: "Expediente Big Bus §4 (Tony, 4 dic 2026): «reembolso total hasta 24 horas»; acuerdo v3, cl. 4.1; PO 16-12-2026" },
};

// REQ-11465
export const colchonHoras = (agencyId: string | null | undefined): number => (agencyId ? COLCHON_CANCELACION_HORAS[agencyId]?.horas ?? 0 : 0);
/** REQ-11835: lo que dicen el comprobante, el carrito y Mila cuando la ficha dice «Ver política»: sin porcentajes que el proveedor no fijó. */
export const NOTA_VER_POLITICA = {
  note: "La devolución depende de los servicios incluidos (vuelos, entradas o fechas especiales): el operador fija por escrito el monto para tu reserva.",
  noteEn: "Your refund depends on the services included (flights, tickets or special dates): the operator sets the amount for your booking in writing.",
} as const;
/** REQ-12349: la misma nota en los otros idiomas en que se vende. */
export const NOTA_VER_POLITICA_TRAD: Readonly<Record<string, string>> = {
  pt: "O reembolso depende dos serviços incluídos (voos, ingressos ou datas especiais): o operador define por escrito o valor para a sua reserva.",
  fr: "Le remboursement dépend des services inclus (vols, billets d'entrée ou dates spéciales) : l'opérateur fixe par écrit le montant pour votre réservation.",
  de: "Die Erstattung hängt von den enthaltenen Leistungen ab (Flüge, Eintrittskarten oder besondere Termine): Der Veranstalter legt den Betrag für Ihre Buchung schriftlich fest.",
  it: "Il rimborso dipende dai servizi inclusi (voli, biglietti o date speciali): l'operatore stabilisce per iscritto l'importo per la tua prenotazione.",
};

// REQ-11465
export const verPolitica = (tripId: string): boolean => tripId in CANCELACION_VER_POLITICA;

/**
 * REQ-12393: excepción del acuerdo que no cabe en los tramos y va junto a ellos. Fantástica China (Tour Regular): con más de
 * 45 días no hay cargo, salvo que la factura fije un pago anterior; ahí se cobra solo lo que el operador no recupere.
 */
export const EXCEPCION_POR_AGENCIA: Readonly<Record<string, { texto: Readonly<Record<string, string>>; fuente: string }>> = {
  "ag-fch": {
    fuente: "Acuerdo Fantástica China v6 firmado, cl. 4.1 y 4.6",
    texto: {
      es: "Excepción: si tu reserva exige un pago anticipado al operador (hoteles de alta gama, vuelos muy solicitados o temporada alta), puede haber un cargo aunque canceles con más de 45 días. Es solo lo que el operador no pueda recuperar, con comprobante.",
      en: "Exception: if your booking requires an advance payment to the operator (high-end hotels, high-demand flights or peak season), a charge may apply even if you cancel more than 45 days ahead. It covers only what the operator cannot recover, with proof.",
      pt: "Exceção: se a sua reserva exigir um pagamento antecipado ao operador (hotéis de alto padrão, voos muito procurados ou alta temporada), pode haver uma cobrança mesmo que você cancele com mais de 45 dias. É só o que o operador não conseguir recuperar, com comprovante.",
      fr: "Exception : si votre réservation exige un paiement anticipé à l'opérateur (hôtels haut de gamme, vols très demandés ou haute saison), des frais peuvent s'appliquer même si vous annulez plus de 45 jours avant. Ils couvrent uniquement ce que l'opérateur ne peut pas récupérer, justificatif à l'appui.",
      de: "Ausnahme: Verlangt Ihre Buchung eine Vorauszahlung an den Veranstalter (gehobene Hotels, stark gefragte Flüge oder Hochsaison), können auch bei einer Stornierung mehr als 45 Tage vorher Kosten anfallen. Berechnet wird nur, was der Veranstalter nicht zurückerhält, mit Nachweis.",
      it: "Eccezione: se la tua prenotazione richiede un pagamento anticipato all'operatore (hotel di alta gamma, voli molto richiesti o alta stagione), può esserci un addebito anche se cancelli con più di 45 giorni di anticipo. Copre solo ciò che l'operatore non può recuperare, con ricevuta.",
    },
  },
};

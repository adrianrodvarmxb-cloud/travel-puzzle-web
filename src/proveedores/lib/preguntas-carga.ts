/**
 * REQ-10813 (plan REQ-3457 §3 «Carga inicial: preguntas abiertas por proveedor» y §8; G5-A: «Primero los 7 publicados»).
 * Puro: la lista inicial de preguntas abiertas de los 7 proveedores publicados, el SQL de carga (solo la columna
 * `preguntas` de la 0033, REQ-10649) y su punto de regreso. Las preguntas salen de lo que ya se les pidió por correo
 * (hilos del 11 y 12 nov 2026 y borradores del 19 nov en el Proyecto de Claude, `claude/primeros-correos-proveedores-2026-11-19.md`);
 * lo ya recibido no se vuelve a pedir. Nunca montos, porcentajes, cuentas ni datos fiscales (`sinMontos`).
 * Sin red, sin base, sin reloj: quien carga (`src/scripts/carga-preguntas.ts`) simula por defecto.
 */
import type { Pregunta, Tema } from "./preguntas";
import type { ProveedorSemilla } from "./directorio";

/** Los 7 publicados de la firma G5-A (12 nov 2026). Tangol también está publicado, pero va por API y no se le escribe por esta vía. */
export const PUBLICADOS_G5 = ["big-bus-tours", "destino-colombia", "exotic-escapes", "extime-travel", "fantastica-china", "inca-world-peru", "turismo-asiatico"] as const;
export type PublicadoG5 = (typeof PUBLICADOS_G5)[number];

const p = (proveedor: PublicadoG5, n: number, tema: Tema, desde: string, es: string, en: string, req: string | null = null): Pregunta =>
  ({ id: `${proveedor}:${String(n).padStart(2, "0")}`, tema, es, en, req, desde, cerrada: null });

// REQ-10813
export const PREGUNTAS_INICIALES: Record<PublicadoG5, Pregunta[]> = {
  "big-bus-tours": [
    p("big-bus-tours", 1, "cancelacion", "2026-11-11",
      "Reglas de cancelación y cambio de fecha por producto, y cómo procesan los reembolsos.",
      "Cancellation and date-change rules per product, and how refunds are processed."),
    p("big-bus-tours", 2, "pago", "2026-11-11",
      "Cómo se liquidan las reservas hechas por el Partner Booking Platform y si algo cambia cuando Ventrata OCTO esté activo.",
      "How we settle bookings made through the Partner Booking Platform, and whether anything changes once Ventrata OCTO is live."),
    p("big-bus-tours", 3, "tarifas", "2026-11-11",
      "Permiso por escrito para usar sus fotos oficiales y su logo en travelpuzzle.com.mx (hoy usamos fotos de archivo).",
      "Written permission to use your official photos and logo on travelpuzzle.com.mx (today we only use stock photos)."),
    p("big-bus-tours", 4, "alta", "2026-11-11",
      "Sus términos y condiciones para socios y sus comentarios al acuerdo de intermediación (ES/EN) del 11 de noviembre.",
      "Your partner terms and conditions, and your comments on the intermediation agreement (ES/EN) sent on 11 November.", "REQ-1366"),
    p("big-bus-tours", 5, "alta", "2026-11-11",
      "Datos legales de la empresa y los nombres y domicilios que deben aparecer en el acuerdo.",
      "Your company's legal details and the names and addresses that should appear in the agreement."),
  ],
  "destino-colombia": [
    p("destino-colombia", 1, "cancelacion", "2026-11-11",
      "La política de cancelación exacta por circuito (sus términos de 2023 no la definen) y la cancelación de hoteles por plan.",
      "The exact cancellation policy per circuit (your 2023 terms do not define it) and hotel cancellation per plan."),
    p("destino-colombia", 2, "calendario", "2026-11-11",
      "Las tarifas para compras después del 15 de diciembre de 2026 (nos dijeron que las compartirían la semana siguiente al 13 de noviembre).",
      "Rates for purchases after 15 December 2026 (you mentioned you would share them the week after 13 November)."),
    p("destino-colombia", 3, "pago", "2026-11-11",
      "Plazo y moneda de la factura por reserva.",
      "Payment term and currency of the invoice per booking."),
    p("destino-colombia", 4, "alta", "2026-11-11",
      "La versión 2026 de sus términos y condiciones, marcando lo que cambió frente a 2023.",
      "The 2026 version of your terms and conditions, marking what changed from 2023."),
    p("destino-colombia", 5, "alta", "2026-11-11",
      "Sus comentarios al acuerdo de intermediación tras revisarlo con su representante legal, incluidas las cláusulas 3.6 y 8.2.",
      "Your comments on the intermediation agreement after reviewing it with your legal representative, including clauses 3.6 and 8.2."),
  ],
  "exotic-escapes": [
    p("exotic-escapes", 1, "tarifas", "2026-11-11",
      "Vuelos internos: quién emite el boleto, tarifa, reglas de cambio y cancelación, y quién reembolsa si la aerolínea cambia.",
      "Domestic flights: who issues the ticket, fare, change and cancellation rules, and who refunds if the airline changes.", "REQ-1375"),
    p("exotic-escapes", 2, "cancelacion", "2026-11-11",
      "Confirmar si Sri Lanka cancela sin cargo con más de 21 días (el tarifario 2027/28 dice 21; nuestra base dice 22) y la política para agencias (cláusula 4.5).",
      "Confirm whether Sri Lanka cancels free of charge beyond 21 days (the 2027/28 rate sheet says 21; our records say 22) and the agency policy (clause 4.5).", "REQ-1376"),
    p("exotic-escapes", 3, "calendario", "2026-11-11",
      "Fechas del Festival de Kandy y el precio de la temporada de Navidad en India.",
      "Dates of the Kandy Festival and the Christmas-season price in India."),
    p("exotic-escapes", 4, "tarifas", "2026-11-11",
      "Confirmar que las actualizaciones de tarifas nos llegarán por correo (cláusula 8.2).",
      "Confirm that rate updates will reach us by email (clause 8.2)."),
    p("exotic-escapes", 5, "alta", "2026-11-11",
      "Permiso de fotos con crédito (cláusula 6.1), datos legales de la empresa y el Anexo 2 (documentos de la parte B).",
      "Photo permission with credit (clause 6.1), your company's legal details and Annex 2 (party B documents).", "REQ-1378"),
  ],
  "extime-travel": [
    p("extime-travel", 1, "tarifas", "2026-11-11",
      "Las fotos de los 20 productos que les listamos, con la línea de crédito que quieren que usemos.",
      "The images for the 20 products we listed, with the credit line you want us to use."),
    p("extime-travel", 2, "calendario", "2026-11-11",
      "El idioma de operación de los 46 productos que les señalamos.",
      "The operating language of the 46 products we flagged."),
    p("extime-travel", 3, "cancelacion", "2026-11-11",
      "El programa de 5 días y 4 noches: cuál es la versión vigente, porque difiere entre sus documentos.",
      "The 5-day/4-night programme: which version is current, since it differs between your documents."),
    p("extime-travel", 4, "pago", "2026-11-11",
      "Una nueva fecha para la llamada que propusimos para el 17 o 18 de noviembre, si no se realizó.",
      "A new slot for the call we proposed for 17–18 November, if it did not take place."),
    p("extime-travel", 5, "alta", "2026-11-11",
      "Sus comentarios al acuerdo de intermediación que les enviamos el 11 de noviembre.",
      "Your comments on the intermediation agreement we sent on 11 November.", "REQ-1398"),
  ],
  "fantastica-china": [
    p("fantastica-china", 1, "pago", "2026-11-12",
      "Confirmar que el plazo de pago va en la factura de cada reserva y solo por transferencia, y el correo al que debemos mandar las reservas.",
      "Confirm that the payment term goes on each booking's invoice and by bank transfer only, and the email address where we should send bookings.", "REQ-1675"),
    p("fantastica-china", 2, "calendario", "2026-11-12",
      "Si hay salidas del 18 al 30 de enero, y los recargos por fecha (Feria de Cantón y salidas fuera de lunes, martes y jueves) con sus fechas 2027.",
      "Whether there are departures from 18 to 30 January, and the date surcharges (Canton Fair and departures outside Monday, Tuesday and Thursday) with their 2027 dates."),
    p("fantastica-china", 3, "cancelacion", "2026-11-12",
      "Qué pasa con la reubicación del viajero si una aerolínea cambia un vuelo interno.",
      "What happens with the traveller's rebooking if an airline changes a domestic flight."),
    p("fantastica-china", 4, "tarifas", "2026-11-12",
      "Confirmar por escrito la regla de la cláusula 8.2: las tarifas contratadas no cambian salvo variación del tipo de cambio o reservas de última hora.",
      "Confirm in writing the rule of clause 8.2: contracted rates do not change except for exchange-rate variation or last-minute bookings."),
    p("fantastica-china", 5, "alta", "2026-11-12",
      "Datos legales de la empresa y permiso de fotos con crédito.",
      "Your company's legal details and photo permission with credit."),
  ],
  "inca-world-peru": [
    p("inca-world-peru", 1, "cancelacion", "2026-11-19",
      "La penalidad de cancelación entre 61 y 31 días antes de la llegada (la tabla del tarifario salta de 62 a 16 días).",
      "The cancellation penalty between 61 and 31 days before arrival (the rate sheet table jumps from 62 to 16 days)."),
    p("inca-world-peru", 2, "tarifas", "2026-11-19",
      "Vigencia del tarifario, si el precio base es por persona en habitación doble, y los productos que aparecen sin tarifa.",
      "Validity of the rate sheet, whether the base price is per person in a double room, and the products that appear without a rate."),
    p("inca-world-peru", 3, "calendario", "2026-11-19",
      "La anticipación mínima para reservar por producto (vemos 10 y 60 días según el caso), la duración corregida de «Descubriendo el Perú» (que quedaron de enviarnos el 5 de noviembre) y la de «Siguiendo la Ruta del Sur»: el itinerario del PDF termina el día 8 con 7 noches de hotel, pero la portada dice 9 días / 8 noches.",
      "Minimum booking lead time per product (we see 10 and 60 days depending on the case), the corrected duration of «Descubriendo el Perú» (which you offered to send on 5 November) and that of «Siguiendo la Ruta del Sur»: the PDF itinerary ends on day 8 with 7 hotel nights, but the cover says 9 days / 8 nights."),
    p("inca-world-peru", 4, "pago", "2026-11-19",
      "El contacto operativo de reservas (además del teléfono 24/7 que ya tenemos) y las fotos oficiales que nos ofrecieron el 9 de noviembre.",
      "The operational booking contact (besides the 24/7 phone we already have) and the official photos offered on 9 November.", "REQ-1524"),
    p("inca-world-peru", 5, "alta", "2026-11-19",
      "La forma y el plazo de pago de cada reserva, y si tienen API, portal o listado en Excel.",
      "Payment method and terms for each booking, and whether you have an API, portal or Excel listing.", "REQ-10574"),
  ],
  "turismo-asiatico": [
    p("turismo-asiatico", 1, "tarifas", "2026-11-19",
      "Cuándo tendrán el precio de los hoteles que siguen en TBA en los tarifarios de Singapur y Kuala Lumpur.",
      "When you will have rates for the hotels still marked TBA in the Singapore and Kuala Lumpur rate sheets."),
    p("turismo-asiatico", 2, "cancelacion", "2026-11-19",
      "Confirmar si la tabla de cancelación de sus términos y condiciones 2026 aplica también a los 8 tours de día de Singapur y Kuala Lumpur.",
      "Please confirm whether the cancellation table in your 2026 terms and conditions also applies to the 8 day tours in Singapore and Kuala Lumpur."),
    p("turismo-asiatico", 3, "calendario", "2026-11-19",
      "Confirmar las salidas en domingo y los vuelos internos Kuala Lumpur–Sandakan (quién los emite y a qué tarifa).",
      "Confirm Sunday departures and the Kuala Lumpur–Sandakan domestic flights (who issues them and at what fare)."),
    p("turismo-asiatico", 4, "pago", "2026-11-19",
      "Si el almuerzo de los tours de Kuala Lumpur y Melaka está incluido: el itinerario lo menciona y el tarifario lo cobra como extra.",
      "Whether lunch is included in the Kuala Lumpur and Melaka tours: the itinerary mentions it and the rate sheet charges it as an extra."),
    p("turismo-asiatico", 5, "alta", "2026-11-19",
      "El acuerdo de intermediación para revisión y firma, datos legales (licencia KPL) y permiso de fotos con crédito.",
      "The intermediation agreement for review and signature, legal details (KPL licence) and photo permission with credit."),
  ],
};

/** Montos, porcentajes, cuentas y datos fiscales no viajan en una pregunta (plan §8; REQ-10718: netos solo en el Proyecto). */
// REQ-10813
export function sinMontos(texto: string): boolean {
  const monto = /(\$|€|£|\b(?:USD|EUR|MXN|THB|RMB|CNY|PEN|COP|MYR|SGD))\s*\d|\d\s*(?:USD|EUR|MXN|THB|RMB|CNY|PEN|COP|MYR|SGD|por ciento|percent)\b|\d\s*%/i;
  const cuenta = /\b\d{7,}\b|\b(?:cuenta|account|IBAN|SWIFT|CLABE)\b[^.]*\d{4,}/i;
  const fiscal = /\b(?:RFC|RUT|CLABE|IBAN|SWIFT|NIT|CURP)\b/;
  return !monto.test(texto) && !cuenta.test(texto) && !fiscal.test(texto);
}

const q = (v: string): string => `'${v.replace(/'/g, "''")}'`;

/** Un UPDATE por proveedor, solo `preguntas` y `updatedAt`, y solo si sigue publicado. Nada se inserta ni se borra. */
// REQ-10813
export function sqlCargaPreguntas(carga: Partial<Record<string, Pregunta[]>>, hoyIso: string): string {
  const ahora = /^\d{4}-\d{2}-\d{2}$/.test(hoyIso) ? `${hoyIso}T00:00:00.000+00:00` : hoyIso;
  return Object.entries(carga)
    .filter((e): e is [string, Pregunta[]] => Array.isArray(e[1]))
    .map(([id, lista]) => `UPDATE "Proveedor" SET "preguntas" = ${q(JSON.stringify(lista))}, "updatedAt" = ${q(ahora)} WHERE "id" = ${q(id)} AND "publicado" = 1;`)
    .join("\n");
}

/** Punto de regreso: respaldo de solo lectura antes y, si hace falta, la columna vuelve a '[]' (REQ-10649). */
// REQ-10813
export function sqlRegresoPreguntas(ids: readonly string[]): { respaldo: string; regreso: string } {
  return {
    respaldo: `SELECT "id", "preguntas" FROM "Proveedor" WHERE "id" IN (${ids.map(q).join(", ")});`,
    regreso: ids.map((id) => `UPDATE "Proveedor" SET "preguntas" = '[]' WHERE "id" = ${q(id)};`).join("\n"),
  };
}

/**
 * Antes de cargar: cada proveedor existe y está publicado en el directorio, su columna sigue vacía (no se pisa lo
 * cargado; cerrar preguntas conserva el historial, G3-A) y ningún texto trae montos. Devuelve los motivos; vacío = ok.
 */
// REQ-10813
export function validarCarga(carga: Partial<Record<string, Pregunta[]>>, directorio: readonly Pick<ProveedorSemilla, "id" | "publicado">[], actuales: Record<string, string | null | undefined>, revisiones: Partial<Record<string, RevisionCompleta | null>> = REVISIONES): string[] {
  const motivos: string[] = [];
  for (const [id, lista] of Object.entries(carga)) {
    if (!lista) continue;
    const d = directorio.find((x) => x.id === id);
    if (!d || !d.publicado) motivos.push(`${id}: no está publicado en el directorio`);
    const actual = (actuales[id] ?? "[]").trim();
    if (actual && actual !== "[]") motivos.push(`${id}: ya tiene preguntas cargadas; no se pisan`);
    const sinRevision = motivoSinRevision(id, revisiones[id]); // REQ-10850
    if (sinRevision) motivos.push(sinRevision);
    if ((PUBLICADOS_G5 as readonly string[]).includes(id)) motivos.push(...motivosReformuladas(id as PublicadoG5, revisiones[id])); // REQ-11123
    for (const pr of lista) if (!sinMontos(pr.es) || !sinMontos(pr.en)) motivos.push(`${pr.id}: trae un monto, porcentaje, cuenta o dato fiscal`);
  }
  return motivos;
}

/**
 * REQ-10850 (PO, 21-11-2026 16:02 CDMX): «necesito que asegures que a ningún proveedor se le vaya a enviar ese cuestionario
 * sin antes haber revisado todo [...] y contestar esas preguntas y en caso de que si falte algo entonces sí se les puede mandar».
 * Registro de la revisión completa de cada proveedor antes de cargarle preguntas: TODOS sus hilos de correo (cuerpo y
 * adjuntos), sus documentos, su contrato con control de cambios y su expediente. Lo que ya está contestado en esas fuentes
 * se quita de su lista. Sin revisión completa registrada aquí, `validarCarga` no deja cargar nada a ese proveedor.
 */
export interface RevisionCompleta {
  fecha: string; // AAAA-MM-DD
  hilos: number; // hilos de correo leídos completos (por dominio, cuentas alternas y nombre)
  adjuntos: boolean; // adjuntos y enlaces compartidos leídos
  contrato: boolean; // contrato o acuerdo, con su control de cambios, revisado
  expediente: string; // ruta del expediente en el Proyecto que lo registra
  contestadas: number; // preguntas quitadas porque ya estaban contestadas
  /** id de la pregunta quitada → dónde está la respuesta (correo, documento o expediente, con fecha). */
  quitadas: Record<string, string>;
  /**
   * REQ-11123: id de la pregunta que sigue abierta → su texto reducido a solo lo que falta, con la fuente de lo que ya se
   * contestó. La lista inicial no se toca (es el historial de lo que se pidió); lo que se carga es la versión reformulada.
   */
  reformuladas?: Record<string, { es: string; en: string; fuente: string }>;
}

// REQ-10850: se llena proveedor por proveedor al terminar su revisión; null = sin revisar = no se carga.
export const REVISIONES: Record<PublicadoG5, RevisionCompleta | null> = {
  // REQ-11123, 06-12-2026: 4 hilos con mensajes posteriores al 21-11 leídos completos (principal: 25 nov y 1 dic nuestros, 26 nov
  // Rosie, 4 dic Tony Wong; casos 751038 y 754661 de Trade Support). El 4 dic Tony contestó los 8 puntos; sus adjuntos son solo
  // imágenes de firma: el «Global Trade Agreement» que dice adjuntar no llegó. Sin cambios en `legal/vigente/` (Big Bus no tiene ahí).
  "big-bus-tours": {
    fecha: "2026-12-06", hilos: 6, adjuntos: true, contrato: true, expediente: "proveedores/big-bus-expediente-2026-11-18.md", contestadas: 2,
    quitadas: {
      "big-bus-tours:03": "Correo de Tony Wong del 4 dic 2026, punto 4: Big Bus aprueba el uso de todas las fotos y logos que entregue directamente al revendedor (sitio incluido)",
      "big-bus-tours:05": "Correo de Tony Wong del 4 dic 2026, punto 7: número de IVA de Big Bus Tours Limited y firmante Tony Wong (Head of Sales, Americas); domicilio de oficinas en la firma de Rosie (Londres)",
    },
    reformuladas: {
      "big-bus-tours:01": {
        es: "Cómo se hace un cambio de fecha de una reserva de la plataforma de socios, y cómo se tramita el reembolso cuando se cancela a tiempo (sus términos de la plataforma dicen que el socio no reembolsa directamente).",
        en: "How to change the date of a partner platform booking, and how the refund is handled when it is cancelled in time (your platform terms say the partner cannot refund directly).",
        fuente: "Tony Wong, 4 dic 2026, punto 1: cancelación con reembolso total hasta 24 horas en todos los productos; falta el cambio de fecha y el trámite del reembolso",
      },
      "big-bus-tours:02": {
        es: "El volumen mínimo de ventas para calificar a la cuenta a crédito con facturación mensual, y si el pago sigue siendo con tarjeta cuando reservemos por la API de Ventrata.",
        en: "The minimum sales volume to qualify for a credit account with monthly billing, and whether payment is still by card once we book through the Ventrata API.",
        fuente: "Tony Wong, 4 dic 2026, punto 3: hoy tarjeta en la plataforma; transferencia solo con cuenta a crédito mensual si se califica",
      },
      "big-bus-tours:04": {
        es: "Reenviarnos el Big Bus Global Trade Agreement, que no llegó adjunto a su correo del 4 de diciembre, y sus comentarios a nuestro acuerdo de intermediación; nuestra idea es incluir el suyo como anexo del nuestro.",
        en: "Please resend the Big Bus Global Trade Agreement, which was not attached to your email of 4 December, and your comments on our intermediation agreement; our idea is to include yours as an annex to ours.",
        fuente: "Tony Wong, 4 dic 2026, punto 5: dice adjuntar el Global Trade Agreement (el correo no lo trae) y pregunta si se firman ambos o el suyo como anexo",
      },
    },
  },
  // REQ-11123, 06-12-2026: desde el 21-11 solo llegaron boletines de marketing@ (23 y 25 nov, 1 y 3 dic). El del 23 nov,
  // «Colombia 2027: conoce nuestros circuitos», trae 20 enlaces a sus «Circuitos por Colombia 2027» con «tarifas netas en USD»
  // que pueden contestar la pregunta 02 (tarifas para compras después del 15 dic 2026), pero el proxy de la nube no abre esos
  // enlaces (URL demasiado larga). Sin leerlos la revisión no está completa: NO SE CARGA hasta que alguien los abra (REQ-10850).
  // REQ-11128, 06-12-2026: se abrieron los 21 enlaces del boletín «Colombia 2027: conoce nuestros circuitos» (23 nov,
  // marketing@): son los PDF de los circuitos PC 010–PC 030, «Actualizado Nov 17/26», con tarifas netas USD Ene–Dic 2026 y
  // Ene–Dic 2027 (no se copian aquí). Su enlace «Ver Términos y Condiciones aquí» (destinocolombia.com/page/terminos-y-condiciones)
  // responde 404. Ningún hilo trae comentarios al acuerdo.
  "destino-colombia": {
    fecha: "2026-12-06", hilos: 6, adjuntos: true, contrato: true, expediente: "proveedores/destino-colombia-expediente-2026-11-17.md", contestadas: 3,
    quitadas: {
      "destino-colombia:01": "Términos y condiciones (nov 2023, adjunto del 6 nov): tours y traslados con menos de 48 h, 100 %; hoteles según cada hotel, informado al confirmar; no hay política fija por circuito",
      "destino-colombia:02": "Boletín «Colombia 2027: conoce nuestros circuitos» (23 nov 2026): los 21 PDF Circuitos por Colombia 2027, actualizados el 17 nov 2026, traen tarifas de enero a diciembre de 2027",
      "destino-colombia:03": "Términos y condiciones (nov 2023): todas las reservas se prepagan en USD en las fechas de la liquidación; correo del 6 nov: pago total antes del ingreso",
    },
    reformuladas: {
      "destino-colombia:04": {
        es: "Sus términos y condiciones vigentes: el enlace «Ver Términos y Condiciones aquí» de los circuitos 2027 responde 404; ¿nos los pueden enviar, marcando lo que cambió frente a la versión de 2023?",
        en: "Your current terms and conditions: the «Ver Términos y Condiciones aquí» link in the 2027 circuits returns a 404; could you send them, marking what changed from the 2023 version?",
        fuente: "Boletín del 23 nov 2026: los 21 PDF enlazan a destinocolombia.com/page/terminos-y-condiciones, que responde 404 (revisado el 6 dic 2026)",
      },
    },
  },
  // REQ-11123, 06-12-2026: hilo del acuerdo v3 (26 nov nuestro, 27 nov Priya, 2 dic RNT nuestro, 2 dic Priya con licencia,
  // constitución, GST, PAN y póliza, revisados el 3 dic; la imagen de la cuenta no se copia). Priya pasa el acuerdo a firma; no
  // mandó fotos, montos de Navidad ni el documento del firmante. Contrato vigente: v3 ES/EN, solo cambió el RNT de la Parte A.
  "exotic-escapes": {
    fecha: "2026-12-06", hilos: 2, adjuntos: true, contrato: true, expediente: "proveedores/exotic-escapes-expediente-2026-11-15.md", contestadas: 3,
    quitadas: {
      "exotic-escapes:01": "Correo de Priya Chauhan del 19 nov 2026: emite Exotic o su proveedor autorizado y asiste con cambios o reembolsos según la aerolínea",
      "exotic-escapes:02": "Correo de Priya Chauhan del 19 nov 2026: Sri Lanka tiene la misma cancelación que India; la de agencias ya está en sus Condiciones generales 2027",
      "exotic-escapes:04": "Correo de Priya Chauhan del 19 nov 2026: acepta la cláusula 8.2",
    },
    reformuladas: {
      "exotic-escapes:03": {
        es: "Los suplementos de Navidad y Año Nuevo y las cenas obligatorias por destino y hotel (quedaron de enviarlos al confirmarlos con sus proveedores), y las fechas del Festival de Kandy 2027.",
        en: "The Christmas and New Year supplements and compulsory dinners by destination and hotel (you offered to send them once confirmed with your suppliers), and the dates of the Kandy Festival 2027.",
        fuente: "Priya Chauhan, 19 nov 2026, punto 4: los suplementos dependen de destino, hotel y fecha y los mandan al confirmarlos; no llegaron al 6 dic; Kandy sin respuesta",
      },
      "exotic-escapes:05": {
        es: "El enlace con las fotos que nos ofrecieron por WeTransfer y su permiso por escrito para usarlas con crédito a Exotic Escapes (cláusula 6.1), y el nombre, cargo y documento de facultades de quien firmará el acuerdo.",
        en: "The link to the photos you offered via WeTransfer and your written permission to use them with credit to Exotic Escapes (clause 6.1), and the name, title and proof of authority of the person who will sign the agreement.",
        fuente: "Priya Chauhan, 2 dic 2026: licencia de operador, constitución, GST, PAN y póliza recibidos (datos legales y Anexo 2 cubiertos); fotos y firmante siguen sin llegar",
      },
    },
  },
  // REQ-11123, 06-12-2026: hilo del programa 2027 V2 (23 nov dos de Amandine; 25 nov, 1 y 2 dic nuestros; 4 dic Amandine con la 49B de
  // invierno, la hoja de cancelación y el acuerdo de depósito y crédito, leídos el 5 dic) e hilo nuevo con Palisis (4 dic). Contrato
  // vigente: v3, solo cambió el RNT. Extime no ha comentado el acuerdo.
  "extime-travel": {
    fecha: "2026-12-06", hilos: 5, adjuntos: true, contrato: true, expediente: "proveedores/extime-expediente-2026-11-15.md", contestadas: 4,
    quitadas: {
      "extime-travel:01": "Correo de Amandine del 4 dic 2026: fotos de los 20 productos por enlaces de SwissTransfer, autorizadas con el crédito «© Extime Travel»",
      "extime-travel:02": "Correo de Amandine del 23 nov 2026: los 46 productos son actividades sin guía, por eso no indican idioma; sus agentes hablan inglés y español",
      "extime-travel:03": "Correo de Amandine del 4 dic 2026: los dos programas de 5 días están vigentes; 5D4N incluye alojamiento y 5D no",
      "extime-travel:04": "Correos de Amandine del 23 nov (propuso fechas) y del 4 dic 2026: sin problema en seguir por correo; la llamada ya no se pide",
    },
    reformuladas: {
      "extime-travel:05": {
        es: "Sus comentarios al acuerdo de intermediación v3 que les enviamos el 25 de noviembre (con el registro de turismo actualizado el 2 de diciembre), o su conformidad para pasarlo a firma con Pierre Dubernet.",
        en: "Your comments on the v3 intermediation agreement we sent on 25 November (with the tourism registry updated on 2 December), or your approval to move it to signature with Pierre Dubernet.",
        fuente: "Amandine, 4 dic 2026: firmante Pierre Dubernet, secretario general; no comenta el acuerdo",
      },
    },
  },
  // 21-11-2026: los 5 hilos (2026-2027 y temporadas anteriores), tarifarios 2027-2028 leídos (condiciones completas) y acuerdo v2 con control de cambios; respuestas del 12, 17 y 19 nov.
  "fantastica-china": {
    fecha: "2026-11-21", hilos: 5, adjuntos: true, contrato: true, expediente: "proveedores/fantastica-china-expediente-2026-11-15.md", contestadas: 5,
    quitadas: {
      "fantastica-china:01": "Correo de Beibei del 12 nov 2026: la fecha límite va en la factura de cada reserva, solo transferencia; las reservas se mandan a Beibei",
      "fantastica-china:02": "Tarifario Tour Regular 2027-2028: sin salidas del 18 al 30 ene 2028 (Año Nuevo Chino); Feria de Cantón del 6 al 26 abr y del 7 al 28 oct 2027; suplemento por otros días de la semana",
      "fantastica-china:03": "Correo de Beibei del 12 nov 2026: Fantástica China reubica al viajero si la aerolínea cambia o cancela",
      "fantastica-china:04": "Tarifario 2027-2028, notas 14 y 15, confirmado por Beibei el 12 nov 2026: fuera de esas notas las tarifas no cambian",
      "fantastica-china:05": "Fotos autorizadas con crédito el 4 nov 2026; razón social dada por Zhou Fan el 17 y 19 nov; los datos legales completos llegan con la firma del acuerdo (Anexo 2), ya pedida",
    },
  },
  // REQ-11123, 06-12-2026: revisión COMPLETA. Tarifario B2B 2026-2027 leído completo desde Drive (12 secciones: presentación,
  // información, Lima, Cusco, Machu Picchu, Puno, Arequipa, Paracas/Ica/Nazca, Chachapoyas, suplementos, programas y términos B2B);
  // sin correos nuevos de Inca World desde el 9 nov (búsqueda del 6 dic por sus tres cuentas y el nombre). Sin acuerdo propio
  // (aceptaron por correo el resumen de publicación del 4 nov). Las tarifas netas no se copian aquí ni al expediente.
  "inca-world-peru": {
    fecha: "2026-12-06", hilos: 4, adjuntos: true, contrato: true, expediente: "proveedores/inca-world-expediente-2026-11-17.md", contestadas: 3,
    quitadas: {
      "inca-world-peru:01": "Correo de César Pilares del 5 nov 2026, punto 4: no hay penalidad fija de 61 a 31 días; entradas a Machu Picchu y otros ingresos no reembolsables una vez comprados, boletos de tren según el operador ferroviario, los demás servicios según los proveedores y los gastos incurridos, hoteles con política especial se informan al confirmar. El tarifario (T&C B2B, cláusula 8) tampoco trae ese tramo",
      "inca-world-peru:02": "Correo de César Pilares del 5 nov 2026, puntos 1, 2 y 6: vigencia 1 ene a 31 dic 2027; precio por persona en doble desde 2 pasajeros, hotel 3 estrellas, sencilla al mismo valor que la doble; los productos sin tarifa (MP-04 a MP-06, CUS-TR11/TR12, ICA-01, PROG-TRK-05 y suplementos) se cotizan caso por caso",
      "inca-world-peru:04": "Correo de César Pilares del 5 nov 2026, punto 7 (reservas: centralincaworldtravel@gmail.com; emergencias 24/7 el teléfono que ya tenemos) y del 9 nov 2026 (fotos oficiales por tour y por destino enviadas en «inca world peru.rar» por Drive; REQ-1524)",
    },
    reformuladas: {
      "inca-world-peru:03": {
        es: "La anticipación mínima para reservar los servicios que no son Machu Picchu ni Huayna Picchu (en sus programas vemos 10 y 60 días según el caso), y la duración vigente de «Siguiendo la Ruta del Sur»: el tarifario y el itinerario dicen 8 días y 7 noches, y su correo del 5 de noviembre dice 9 días y 8 noches.",
        en: "The minimum booking lead time for services other than Machu Picchu and Huayna Picchu (your programmes show 10 and 60 days depending on the case), and the current duration of «Siguiendo la Ruta del Sur»: the rate sheet and the itinerary say 8 days and 7 nights, while your email of 5 November says 9 days and 8 nights.",
        fuente: "Tarifario B2B 2026-2027, «Información del tarifario» y T&C 11: Machu Picchu 3 meses y Huayna Picchu 7 meses; sección Programas: «Descubriendo el Perú» 9D/8N (la duración corregida queda contestada) y «Siguiendo la Ruta del Sur» 8D/7N, distinto del correo del 5 nov",
      },
      "inca-world-peru:05": {
        es: "Si tienen API, portal de agencias o un listado en Excel de sus servicios; la forma de pago ya la tenemos en su tarifario.",
        en: "Whether you have an API, an agency portal or an Excel listing of your services; we already have the payment terms from your rate sheet.",
        fuente: "Tarifario B2B 2026-2027, T&C 6: agencias nuevas en prepago, plazos y condiciones al confirmar cada reserva, transferencia bancaria o enlace de pago con tarjeta",
      },
    },
  },
  // REQ-11123, 06-12-2026: sin correos nuevos desde el 21-11 (búsqueda por dominio y nombre: ningún hilo); sin acuerdo en
  // `legal/vigente/`. Las 3 preguntas siguen abiertas tal cual.
  "turismo-asiatico": {
    fecha: "2026-12-06", hilos: 1, adjuntos: true, contrato: true, expediente: "proveedores/turismo-asiatico-expediente-2026-11-18.md", contestadas: 2,
    quitadas: {
      "turismo-asiatico:03": "Correo de Sergi del 5 nov 2026: llegadas los miércoles a Kuala Lumpur y los domingos a Singapur; no venden vuelos internos",
      "turismo-asiatico:05": "T&C 2026 y firma de Sergi: razón social, número de empresa y licencia; fotos: no autorizan, recomiendan banco de imágenes (5 nov 2026); el acuerdo lo enviamos nosotros",
    },
  },
};

// REQ-10850: lo que de verdad falta preguntar: la lista inicial menos lo que la revisión encontró contestado.
// REQ-11123: y lo que sigue abierto, reformulado a solo lo que falta.
export function preguntasPorCargar(id: PublicadoG5, revisiones: Partial<Record<string, RevisionCompleta | null>> = REVISIONES): Pregunta[] {
  const quitadas = revisiones[id]?.quitadas ?? {};
  const reformuladas = revisiones[id]?.reformuladas ?? {};
  return PREGUNTAS_INICIALES[id]
    .filter((pr) => !(pr.id in quitadas))
    .map((pr) => (reformuladas[pr.id] ? { ...pr, es: reformuladas[pr.id].es, en: reformuladas[pr.id].en } : pr));
}

/** REQ-11123: una reformulación debe ser de una pregunta que existe, que no se quitó, con fuente y sin montos. Vacío = ok. */
export function motivosReformuladas(id: PublicadoG5, r: RevisionCompleta | null | undefined): string[] {
  const motivos: string[] = [];
  for (const [q, v] of Object.entries(r?.reformuladas ?? {})) {
    if (!PREGUNTAS_INICIALES[id].some((p) => p.id === q)) motivos.push(`${q}: reformulada pero no existe`);
    if (r && q in r.quitadas) motivos.push(`${q}: reformulada y quitada a la vez`);
    if (!v.fuente.trim()) motivos.push(`${q}: reformulada sin fuente`);
    if (!sinMontos(v.es) || !sinMontos(v.en)) motivos.push(`${q}: la reformulación trae un monto, porcentaje, cuenta o dato fiscal`);
  }
  return motivos;
}

// REQ-10850
export function motivoSinRevision(id: string, r: RevisionCompleta | null | undefined): string | null {
  if (!r) return `${id}: sin revisión completa de hilos, adjuntos, contrato y expediente (REQ-10850)`;
  const falta = [r.hilos > 0 ? null : "hilos", r.adjuntos ? null : "adjuntos", r.contrato ? null : "contrato", r.expediente ? null : "expediente", /^\d{4}-\d{2}-\d{2}$/.test(r.fecha) ? null : "fecha", Object.keys(r.quitadas ?? {}).length === r.contestadas ? null : "cuenta de quitadas"].filter(Boolean);
  return falta.length ? `${id}: revisión incompleta (falta ${falta.join(", ")}) (REQ-10850)` : null;
}

// REQ-10813
export function resumenPreguntas(carga: Partial<Record<string, Pregunta[]>>): { proveedores: number; total: number; porProveedor: Record<string, number>; porTema: Partial<Record<Tema, number>> } {
  const porProveedor: Record<string, number> = {};
  const porTema: Partial<Record<Tema, number>> = {};
  let total = 0;
  for (const [id, lista] of Object.entries(carga)) {
    if (!lista) continue;
    porProveedor[id] = lista.length;
    total += lista.length;
    for (const pr of lista) porTema[pr.tema] = (porTema[pr.tema] ?? 0) + 1;
  }
  return { proveedores: Object.keys(porProveedor).length, total, porProveedor, porTema };
}

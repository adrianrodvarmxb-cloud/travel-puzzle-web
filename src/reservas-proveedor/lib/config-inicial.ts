// Puro · REQ-11260 (plan REQ-11153 §5): config inicial de reserva bajo solicitud, tomada de cada convenio.
// Todos nacen con reservaModo 'apagado' y cobroAuto false: nada sale hasta encender proveedor por proveedor (PR 6).
// Plazo: el del convenio si lo fija (Exotic 48 h, cláusula 3.4); si no, null = 24 h (gate A firmado).
// Sin netos, comisiones ni cuentas (el repo es público). Tangol queda fuera hasta el gate E (canal manual sin definir).
// REQ-11290: saludo, contacto, trato y copias salen del método de Adri con cada proveedor
// (/mnt/project-files/seguimiento-metodo/<proveedor>.md, sección 3 «Formatos», 11-12-2026). Sin análisis: saludo genérico
// formal en su idioma y de usted. El idioma es el de su ficha en el directorio (no se cambia aquí; el SQL no lo toca).
import { ConfigReservaSchema, type ConfigReserva, type FuenteReserva } from "./config";
import { SALUDO_GENERICO } from "./solicitud";

const GENERICO_ES = SALUDO_GENERICO.es.usted;
const GENERICO_EN = SALUDO_GENERICO.en.usted;

type FuenteEntrada = Omit<FuenteReserva, "sinFuente"> & Partial<Pick<FuenteReserva, "sinFuente">>; // REQ-11303
type Entrada = Omit<Partial<ConfigReserva>, "proveedorId" | "canalReserva" | "fuente"> & Pick<ConfigReserva, "proveedorId" | "canalReserva"> & { fuente: FuenteEntrada };

// REQ-11303 (regla del PO, 11-12-2026): cada entrada lleva su fuente (convenio firmado > correo acordado > términos del
// proveedor) y los términos de cancelación, cambios y pago según esa fuente. Ninguno de los 8 tiene convenio firmado
// (solo Tangol, que no está aquí). Auditoría campo por campo: /mnt/project-files/proveedores-reserva/fuentes-por-proveedor-2026-12-11.md.
const ENTRADAS: Entrada[] = [
  { proveedorId: "fantastica-china", canalReserva: "correo", correoReservas: "operacion03@fantasticachina.com",
    datosObligatorios: ["nombres", "pasaporte", "vuelos", "dieta", "necesidades"], zonaHoraria: "Asia/Shanghai",
    // §3: «Estimado Zhou Fan, estimada Beibei:», de usted, en español y con frases cortas; copia a los dos (cc del hilo).
    // REQ-11303: la cl. 1.5 solo pide copia a Travel Puzzle; las copias a Zhou Fan y Beibei salen del método (sin fuente del proveedor).
    contactoReservas: "Zhou Fan", saludo: "Estimado Zhou Fan, estimada Beibei:", trato: "usted",
    copiasReservas: ["zhoufan@fantasticachina.com", "beibei@fantasticachina.com"],
    // REQ-11191 REQ-11377: asistencia en destino para el voucher (cl. 2.4), correo de Zhou Fan del 16-12-2026; PO «Los dos».
    emergencia: { telefono: "+86 131 6185 4154", oficina: "+86 10 5869 7082",
      fuente: "Correo de Zhou Fan (zhoufan@fantasticachina.com) del 16 dic 2026 a Claudia (cl. 2.4): oficina 861058697082; solo emergencias 8613161854154" },
    // REQ-11303 (agente Reservas, 17-12-2026): la fuente pasa al convenio firmado v6 (Parte B 15-12, Parte A 16-12).
    // REQ-11665 REQ-11666: recordatorio de pago a 45 días (cl. 3.5: fecha de la factura, referencia de 30 a 45 días antes) y
    // guía a 10 días (correo de Zhou Fan del 16-12-2026: «unos 10 días antes», los pide quien lleva la reserva).
    antesDelViaje: { pagoDias: 45, guiaDias: 10,
      fuente: "Acuerdo v6 firmado, cl. 3.5 (pago total en la fecha límite de la factura de cada confirmación; referencia de 30 a 45 días antes de la llegada en Tour Regular) y correo de Zhou Fan (zhoufan@fantasticachina.com) del 16 dic 2026 (teléfonos de los guías de Beijing unos 10 días antes; los pide quien lleva la reserva)" },
    // REQ-11664: el v6 no fija plazo para confirmar; Gate A del PO (11-12-2026): «plazo del convenio o 24 h».
    plazoHoras: 24,
    fuente: { tipo: "convenio_firmado", fecha: "2026-12-16", canal: "correo", correos: ["operacion03@fantasticachina.com"], sinFuente: ["copiasReservas"],
      referencia: "Acuerdo de intermediación Travel Puzzle – Fantástica China v6 firmado (Parte B 15 dic 2026, Parte A 16 dic 2026; knowledge/legal/fantastica-china-v6-2026-12-10): cl. 1.5 (solo correo, con copia a Travel Puzzle), 3.4 (confirmar antes de cobrar), 3.5 (pago por transferencia en la fecha de la factura), 4 (cancelación por tramos) y 4.8 (avisos operativos); contacto de reservas operacion03@ del correo de Zhou Fan del 8 dic 2026" },
    terminos: { cancelacion: "Tour Regular: 10 % de 45 a 30 días antes de la llegada; 20 % de 29 a 17; 30 % de 16 a 11; 50 % de 10 a 3; 100 % en las 48 h previas o no show. Gran Lujo: caso por caso, por escrito en la confirmación.",
      cambios: "En destino pueden cambiar orden de visitas, hoteles y horarios sin reembolso; precio ajustable por tipo de cambio hasta 30 días antes y suplemento en reservas dentro de los 28 días previos.",
      pago: "Pago total por transferencia en la fecha límite de la factura de cada confirmación (referencia: 30 a 45 días antes; Gran Lujo 35). No aceptan tarjeta.",
      // REQ-11303 REQ-11351: tramos de la cl. 4 del v6 (Tour Regular): % que se devuelve si se cancela con al menos N días.
      politica: { type: "custom", tiers: [{ daysBefore: 46, refundPct: 100 }, { daysBefore: 30, refundPct: 90 }, { daysBefore: 17, refundPct: 80 }, { daysBefore: 11, refundPct: 70 }, { daysBefore: 3, refundPct: 50 }, { daysBefore: 0, refundPct: 0 }] } } },
  { proveedorId: "exotic-escapes", emergencia: { telefono: "+91 99993 97708", soloVoz: true, fuente: "Condiciones generales de Exotic Escapes (emergencias 24 h en español), cl. 1.6 del acuerdo; firma de Priya Chauhan" }, // REQ-11864
    canalReserva: "correo", correoReservas: "spain@exoticescapes.co.in", plazoHoras: 48,
    datosObligatorios: ["nombres", "pasaporte", "habitaciones", "regimen", "vuelos"], zonaHoraria: "Asia/Kolkata",
    // §3.4: «Estimada Priya:», en español (§3.3; el cambio a inglés es una decisión pendiente del PO); copia a Priya y Angela.
    // REQ-11303: Exotic nunca dio un buzón de reservas: sus Condiciones generales 2027 ponen spain@ solo para reclamaciones y
    // Priya (19 nov) dice «equipo de operaciones y reservas por correo» sin dirección. Hasta que lo confirmen, inválida.
    contactoReservas: "Priya Chauhan", saludo: "Estimada Priya:", trato: "usted",
    copiasReservas: ["priya.chauhan@exoticescapes.co.in", "angela.ballen@exoticescapes.co.in"],
    fuente: { tipo: "correo_acordado", fecha: "2026-11-19", canal: "correo", correos: [], sinFuente: ["correoReservas", "copiasReservas"],
      referencia: "Correo de Priya Chauhan (priya.chauhan@exoticescapes.co.in) del 19 nov 2026, puntos 3, 6 y 8 (reservas por correo con su equipo de operaciones y reservas; pago con moneda y plazo en cada confirmación); Condiciones generales 2027 (PDF del correo de Angela Ballén del 24 ago 2026): «Reservas» y «Política de cancelación»" },
    terminos: { cancelacion: "Servicios terrestres: 25 % de 28 a 21 días antes de la llegada; 50 % de 20 a 14; 75 % de 13 a 7; 100 % con menos de 7 (Sri Lanka igual que India). Navidad, Año Nuevo y festivos: caso por caso. Vuelos internos: según la aerolínea.",
      cambios: "Las reservas se cierran 21 días antes de la llegada; después, un cambio puede llevar suplemento por urgencia o no confirmarse. Confirman en máximo 48 h.",
      pago: "Moneda y plazo los fija cada confirmación (propuesta de Exotic del 19 nov 2026; sin plazo general)." } },
  { proveedorId: "destino-colombia", canalReserva: "correo", correoReservas: "reservas5@destinocolombia.com",
    correoGrupos: { desde: 21, correo: "grupos2@destinocolombia.com" },
    // REQ-11303: «vuelos» sale de sus T&C (no show si llega en otro vuelo que el notificado al confirmar).
    datosObligatorios: ["nombres", "documento", "fechas", "vuelos"], zonaHoraria: "America/Bogota", saludo: GENERICO_ES, trato: "usted",
    fuente: { tipo: "correo_acordado", fecha: "2026-11-05", canal: "correo", correos: ["reservas5@destinocolombia.com", "grupos2@destinocolombia.com"],
      referencia: "Correo de Paulina López (comercial@destinocolombia.com) del 5 nov 2026, punto 4 (reservas de 1 a 20 pasajeros a reservas5@, de 21 en adelante a grupos2@; confirmar disponibilidad antes de cobrar), aceptado por Luisa Fernanda Hurtado el 6 nov 2026; Términos y Condiciones nov 2023 (PDF del correo de Lina Bermúdez, reservas5@, del 6 nov 2026)" },
    terminos: { cancelacion: "Tours y traslados: 100 % con menos de 48 h o no show; boletería de eventos especiales: 100 % desde la confirmación; hoteles: según cada hotel, se informa al confirmar.",
      cambios: "Reservas ya facturadas no cambian de tarifa; reservar con al menos 24 h (con menos, sin garantía de disponibilidad); cambios de vuelo se avisan con al menos 5 h.",
      pago: "Prepago total sin excepción antes del ingreso de los pasajeros, en USD (ajuste si el peso colombiano cae más de 5 %)." } },
  { proveedorId: "inca-world-peru", emergencia: { telefono: "+51 984 708 524", fuente: "Inca World: correo del 5 nov 2026 y T&C (emergencias y asistencia en destino 24/7, teléfono y WhatsApp)" }, // REQ-11864
    canalReserva: "correo", correoReservas: "centralincaworldtravel@gmail.com",
    datosObligatorios: ["nombres", "pasaporte", "fechas"], zonaHoraria: "America/Lima", saludo: GENERICO_ES, trato: "usted",
    fuente: { tipo: "correo_acordado", fecha: "2026-11-05", canal: "correo", correos: ["centralincaworldtravel@gmail.com"],
      referencia: "Correos de César Pilares (centralincaworldtravel@gmail.com) del 4 nov 2026 (acepta las condiciones de publicación: confirmar disponibilidad antes de cobrar) y del 5 nov 2026 (reservas a ese buzón); Términos y Condiciones B2B del tarifario 2026-2027, cl. 5 a 10" },
    terminos: { cancelacion: "Por escrito: 62 días o más sin penalidad (salvo lo emitido); 30 a 16 días 30 %; 15 a 8 días 50 %; 7 a 3 días 80 %; menos de 72 h o no show 100 %. Machu Picchu y Huayna Picchu no reembolsables una vez comprados.",
      cambios: "Por escrito y sujetos a disponibilidad; pueden generar diferencias o penalidades; lo emitido sigue sus propias condiciones. Machu Picchu: 3 meses de anticipación; Huayna Picchu: 7.",
      pago: "Prepago (agencia nueva) por transferencia o enlace de pago con tarjeta; el plazo llega con cada confirmación." } },
  { proveedorId: "jordan-experience", canalReserva: "correo", correoReservas: "sales2@jordanexperience.com",
    copiasReservas: ["sales4@jordanexperience.com"], datosObligatorios: ["nombres", "pasaporte", "vuelos"], zonaHoraria: "Asia/Amman",
    // REQ-11377: expediente jordan-experience-expediente-2026-11-15.md l.17 (tarifario 2027, pp. 35-36): emergencias 24 h en español.
    emergencia: { telefono: "+962 798 985 070", fuente: "Expediente Jordan Experience, sección 2, l.17: «Emergencias 24 h, todos los días, en español» (tarifario 2027, pp. 35-36, leído el 12 dic 2026)" },
    saludo: GENERICO_ES, trato: "usted",
    fuente: { tipo: "correo_acordado", fecha: "2026-11-18", canal: "correo", correos: ["sales2@jordanexperience.com"],
      referencia: "Correo de Yadira Portilla (sales2@jordanexperience.com) del 18 nov 2026 (reservas por correo a sales2@ con copia a sales4@, sin API ni portal; sin anticipación mínima; pago y cancelación de 8 a 14 días); Tarifario 2027 de Jordan Experience, p. 35-36" },
    terminos: { cancelacion: "Sin cargo hasta 15 días antes de la llegada; 7 días antes 50 %; menos de 7 días o no show 100 %; de 8 a 14 días, «por lo general» sin gastos en reservas individuales (falta confirmarlo por escrito).",
      cambios: "Cambio de fecha sin gastos mientras no sea de último momento. Copia del pasaporte al menos 1 semana antes (visado).",
      pago: "Al menos una semana antes de la llegada, en USD, contra la factura que llega con la confirmación; con tarjeta, por enlace con suplemento." } },
  { proveedorId: "turismo-asiatico", emergencia: { telefono: "+60 17 394 0800", soloVoz: true, fuente: "Correo de Ricardo Cruz (Turismo Asiático) del 18 dic 2026, punto 4: asistencia en destino en español, solo para clientes en destino" }, // REQ-11864
    canalReserva: "correo", correoReservas: "reservas@turismoasiatico.com",
    // REQ-11303: sus T&C piden también un teléfono de contacto.
    // REQ-11384: oficina en Petaling Jaya, Selangor, Malasia (expediente turismo-asiatico-expediente-2026-11-18.md l.8).
    datosObligatorios: ["nombres", "pasaporte", "vuelos", "contacto"], zonaHoraria: "Asia/Kuala_Lumpur", saludo: GENERICO_ES, trato: "usted",
    fuente: { tipo: "terminos", fecha: "2026-11-05", canal: "correo", correos: ["reservas@turismoasiatico.com"],
      referencia: "Términos y Condiciones Generales 2026 de Turismo Asiático («2026 T&C Turismo Asiatico.pdf», adjunto al correo de Sergi Matas enviado desde reservas@turismoasiatico.com el 5 nov 2026): «Datos personales y vuelos», «Reserva del viaje y plazos de pagos» (contratación vía email) y «Políticas de cancelación»" },
    terminos: { cancelacion: "Por escrito: hasta 30 días antes del inicio se pierde 30 % del paquete; de 29 a 15 días, 70 %; menos de 15 días, 100 %; más gastos de terceros no recuperables con factura.",
      cambios: "Si ellos cancelan o cambian algo esencial, el cliente elige reembolso o aceptar el cambio; precio revisable hasta 20 días antes por transporte, tasas o tipo de cambio.",
      pago: "Depósito no reembolsable de 30 a 50 % para confirmar y el resto al menos 30 días antes, por transferencia con gastos «OUR»." } },
  // REQ-11330 (corrección del PO, 12-12-2026: «Extime ya estamos esperando ok para correr con API … y con Big Bus lo mismo»):
  // Extime (TourCMS, probada en el canal 3930, espera el «Go» de Palisis) y Big Bus (Ventrata OCTO) reservan por API,
  // no por portal ni por correo: canal "api", fuera del flujo de solicitud bajo pedido (puedeSolicitarPorCorreo = false).
  // Extime §3: Amandine escribe en español; «Estimada Amandine:», de usted (desde el 25 nov).
  // REQ-11303: «pasaporte» y «vuelos» venían de nuestro borrador v5 (cl. 7.2, sin firmar); sus T&C piden hotel y teléfono para la recogida.
  { proveedorId: "extime-travel", canalReserva: "api", idioma: "es", datosObligatorios: ["nombres", "recogida", "contacto"], zonaHoraria: "Europe/Paris",
    // REQ-11790: WhatsApp de atención en destino (no es para reservas).
    emergencia: { telefono: "+33 6 14 96 42 81", fuente: "Correo de Extime, msg 1a298ac08060f3e6 (dic 2026): WhatsApp de atención en destino" },
    contactoReservas: "Amandine Da Cal Alves", saludo: "Estimada Amandine:", trato: "usted",
    fuente: { tipo: "terminos", fecha: "2026-11-23", canal: "api", correos: [],
      referencia: "Sales Terms and Conditions B2B 2026 de Extime (PDF del 27 may 2026) y correos de Amandine Da Cal Alves del 23 nov 2026: reserva en el portal pro.extimetravel.com, efectiva solo con su confirmación; cancelación solo por portal o API; pago con tarjeta al reservar; hoja «Cancellation and change policy_ExtimeTravel_16.10.26»" },
    terminos: { cancelacion: "Cancelación gratis hasta el plazo de cada producto (hora de París: 24, 48, 72 o 96 h; 7 días la cena de fin de año; 21 días paquetes de varios días y Londres); después, sin reembolso. Solo por el portal o por API.",
      cambios: "Solo según disponibilidad, con cargos según producto y tiempo; datos de recogida (hotel y teléfono) al reservar o a booking@ hasta 48 h antes.",
      pago: "Prepago con tarjeta de crédito en el portal al reservar, en euros; no aceptan transferencia." } },
  { proveedorId: "big-bus-tours", canalReserva: "api", idioma: "en", datosObligatorios: ["nombres", "contacto"], zonaHoraria: "Europe/London",
    saludo: GENERICO_EN, trato: "usted",
    fuente: { tipo: "terminos", fecha: "2026-12-04", canal: "api", correos: [], sinFuente: ["datosObligatorios:contacto"],
      referencia: "Big Bus Tours Partner Booking Platform Terms & Conditions (PDF público en bigbustours.com, leído el 5 dic 2026; https://www.bigbustours.com/partner-booking-platform-terms) y correo de Tony Wong (Head of Sales, Americas) del 4 dic 2026: reserva y pago con tarjeta en la plataforma de socios; cancelación con reembolso total hasta 24 h" },
    terminos: { cancelacion: "Reembolso total hasta 24 h antes en todos los productos (Tony Wong, 4 dic 2026); sus T&C (5.13) dicen que el socio no reembolsa directo: por aclarar.",
      cambios: "Sin dato del proveedor sobre cambios de fecha (pregunta abierta).",
      pago: "Con tarjeta en la plataforma de socios al reservar; reembolsos a la misma tarjeta; boleto con QR al instante." } },
];

// REQ-11260, REQ-11330: la lista validada; todas apagadas y sin cobro automático, pase lo que pase en ENTRADAS.
export const CONFIG_RESERVA_INICIAL: ConfigReserva[] = ENTRADAS.map((e) =>
  ConfigReservaSchema.parse({ ...e, reservaModo: "apagado", cobroAuto: false, aprobadasPrevias: 0 }),
);

// REQ-11377, REQ-11864: el contacto de emergencias del operador (solo el que consta con fuente); null si no hay.
// Destino Colombia: el móvil del ejecutivo llega en cada confirmación. Big Bus: sin número publicado por el proveedor.
export const emergenciaDe = (proveedorId: string) => CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === proveedorId)?.emergencia ?? null;

const q = (v: string | number | null): string => (v === null ? "NULL" : typeof v === "number" ? String(v) : `'${v.replace(/'/g, "''")}'`);

/**
 * REQ-11260: SQL para cargar la config en "Proveedor" (columnas de la 0041). Solo UPDATE por id: no crea proveedores
 * ni toca reservaModo, aprobadasPrevias ni cobroAuto (siguen con su valor; por omisión, apagados). No se corre en este PR.
 */
export function sqlConfigInicial(lista: ConfigReserva[], ahora: string): string {
  return lista.map((c) => {
    const sets: [string, string | number | null][] = [
      ["canalReserva", c.canalReserva], ["correoReservas", c.correoReservas], ["correoGrupos", c.correoGrupos ? JSON.stringify(c.correoGrupos) : null],
      ["copiasReservas", JSON.stringify(c.copiasReservas)], ["datosObligatorios", JSON.stringify(c.datosObligatorios)],
      ["plazoHoras", c.plazoHoras],
      ["contactoReservas", c.contactoReservas], ["saludo", c.saludo], ["trato", c.trato], // REQ-11290
      ["fuenteReserva", c.fuente ? JSON.stringify(c.fuente) : null], ["terminosReserva", c.terminos ? JSON.stringify(c.terminos) : null], // REQ-11303
      ["updatedAt", ahora],
    ];
    return `UPDATE "Proveedor" SET ${sets.map(([k, v]) => `"${k}"=${q(v)}`).join(", ")} WHERE "id"=${q(c.proveedorId)};`;
  }).join("\n");
}

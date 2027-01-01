// Puro · REQ-11319 (plan REQ-11153 §2 y §7 PR 5): en cada cambio de estado de la solicitud (recibida, confirmada,
// rechazada, vencida) el sitio le avisa a Mila (zoefel-mila POST /api/avisos/reserva, REQ-075 de ese repo) para que se lo
// diga al viajero por WhatsApp. Si Mila no puede (fuera de la ventana de 24 h o falla), va el correo equivalente.
// Aquí solo se arma el cuerpo (contrato estricto: un campo extra da 400) y el correo; el envío lo hace ../aviso-cliente.ts.
import { ETIQUETA_ITINERARIO } from "@/itinerario/lib/enlace-correo";
import { botonMila, esc, kit, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { constanciaContratacion, formatMXN } from "@/payments/lib/email";
import { armarVoucher, type DatosVoucher } from "./voucher";
import { bloqueAlternativas, type AlternativasCorreo } from "@/acompanamiento/lib/alternativas";
import { filaOperador } from "@/booking/lib/operado-en-destino"; // REQ-10794
import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537
import { datosCopy } from "./datos-copy";
import type { DatoReserva } from "./config";

// REQ-11415 (PO 13-12-2026 «Sí, las 4 plantillas»; zoefel-mila REQ-100): después de la compra también recordatorio del día
// anterior, mañana del tour y reseña. Esos tres no tienen correo aquí: su correo es el del acompañamiento (REQ-11356, REQ-11359).
export type EstadoPostcompra = "recordatorio" | "dia_tour" | "resena";
export type EstadoAviso = "recibida" | "confirmada" | "rechazada" | "vencida" | EstadoPostcompra;

export interface DatosAviso {
  estado: EstadoAviso; folio: string; telefono: string; idioma: "es" | "en" | "pt" | "fr" | "de" | "it" /* REQ-11539; a Mila también (REQ-11541) */; nombre: string; email: string;
  viaje: string; slug?: string | null; fecha?: string | null; hora?: string | null; personas?: number | null; destino?: string | null;
  plazoHoras?: number; confirmacion?: string | null; puntoEncuentro?: string | null; cobrado?: boolean; liberada?: boolean;
  /** REQ-11371, REQ-11380: lo retenido o cobrado y el día en que vence la retención (ya formateado en el servidor). */
  centavos?: number | null; limiteRetencion?: string | null;
  /** REQ-11371: datos de la agencia (primer párrafo de /terminos) y sitio, para la constancia de contratación al cobrar. */
  empresa?: string | null; siteUrl?: string | null;
  /** REQ-11372: el comprobante que va con «¡Confirmado!». */
  voucher?: DatosVoucher | null;
  /** REQ-11360: alternativas de la misma ciudad y calendario de la misma ficha (solo el correo de «no hubo lugar»; no va a Mila). */
  alternativas?: AlternativasCorreo | null;
  /** REQ-10794: operador en destino; en «¡Confirmado!» sin comprobante aparte sale «Servicio operado en destino por: X». No va a Mila. */
  operador?: string | null;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila del correo; no va a Mila. Sin él, el del comprobante. */
  whatsapp?: string | null;
  /** REQ-11895: enlace al formulario «Datos para el operador» si su convenio pide datos que la compra no trae; no va a Mila. */
  datosHref?: string | null;
  datosFaltan?: readonly DatoReserva[];
  /** REQ-12495: enlace privado del itinerario (solo en «¡Confirmado!»); no va a Mila. */
  itinerarioHref?: string | null;
}

// REQ-11895: en «¡Confirmado!», lo único que le toca hacer al viajero va antes que lo demás y dice qué se le pide.
const DATOS = {
  es: { titulo: "Te falta un paso", texto: (q: string) => `El operador necesita estos datos para tu reserva: ${q}. Mándalos cuanto antes.`, boton: "Completar mis datos" },
  en: { titulo: "One step left", texto: (q: string) => `The operator needs these details for your booking: ${q}. Please send them as soon as you can.`, boton: "Complete my details" },
  pt: { titulo: "Falta um passo", texto: (q: string) => `O operador precisa destes dados para sua reserva: ${q}. Envie-os o quanto antes.`, boton: "Completar meus dados" },
  fr: { titulo: "Il reste une étape", texto: (q: string) => `L'opérateur a besoin de ces informations pour votre réservation : ${q}. Envoyez-les dès que possible.`, boton: "Compléter mes informations" },
  de: { titulo: "Noch ein Schritt", texto: (q: string) => `Der Veranstalter benötigt diese Angaben für Ihre Buchung: ${q}. Bitte senden Sie sie so bald wie möglich.`, boton: "Meine Angaben ergänzen" },
  it: { titulo: "Manca un passo", texto: (q: string) => `L'operatore ha bisogno di questi dati per la tua prenotazione: ${q}. Inviali appena puoi.`, boton: "Completa i miei dati" },
} as const;

/** El cuerpo exacto que acepta Mila (AvisoReservaEntrante, .strict()). */
export interface CuerpoAvisoMila {
  negocio: "travel-puzzle"; folio: string; estado: EstadoAviso; telefono: string; idioma: "es" | "en" | "pt" | "fr" | "de" | "it" /* REQ-11541 */; nombre?: string; viaje: string;
  slug?: string; fecha?: string; hora?: string; personas?: number; destino?: string; plazoHoras?: number; confirmacion?: string;
  puntoEncuentro?: string; cobrado?: boolean; liberada?: boolean;
  /** REQ-11415 (zoefel-mila REQ-100 v2): foto del viaje (https) y ruta del botón en el sitio; los agrega enviarAvisoMila. */
  foto?: string; enlace?: string;
}

// Mismos formatos que el esquema de Mila (src/catalogo/schemas/avisoReserva.schema.js).
const FOLIO = /^(?:SOL|TP)-[A-Z0-9]{2,}(?:-[A-Z0-9]{2,})*$/i;
const SLUG = /^[a-z0-9-]{1,80}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{2}:\d{2}$/;

/** REQ-11415: «9:30», «09:30:00» → «09:30» (el formato de Mila); lo demás, undefined. */
export function horaMila(h: string | null | undefined): string | undefined {
  const m = /^\s*(\d{1,2}):(\d{2})/.exec(h ?? "");
  if (!m || +m[1] > 23 || +m[2] > 59) return undefined;
  const x = `${m[1].padStart(2, "0")}:${m[2]}`;
  return HORA.test(x) ? x : undefined;
}

// REQ-11319: sin variable nueva (tope de 128): el origen de MILA_AVISOS_URL (el puente de avisos) + /api/avisos/reserva.
export function urlAvisosReserva(milaAvisosUrl: string | undefined): string | null {
  try {
    const u = new URL(milaAvisosUrl ?? "");
    return u.protocol === "https:" ? `${u.origin}/api/avisos/reserva` : null;
  } catch { return null; }
}

const corta = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : undefined;
};

/** REQ-11319: teléfono como lo acepta Mila (+ opcional y 10 a 15 dígitos); null si no sirve. */
export function telefonoMila(t: string): string | null {
  const s = (t ?? "").trim();
  const d = s.replace(/\D/g, "");
  if (d.length < 10 || d.length > 15) return null;
  return s.startsWith("+") ? `+${d}` : d;
}

// REQ-11319: null = no se puede avisar por Mila (va el correo).
export function cuerpoAvisoMila(a: DatosAviso): CuerpoAvisoMila | null {
  const telefono = telefonoMila(a.telefono);
  const folio = a.folio.trim().toUpperCase();
  const viaje = corta(a.viaje, 200);
  const confirmacion = corta(a.confirmacion, 80);
  if (!telefono || !FOLIO.test(folio) || !viaje) return null;
  if (a.estado === "confirmada" && !confirmacion) return null;
  // REQ-11415: Mila pide la hora o el punto de encuentro en el recordatorio y en el día del tour (400 sin ellos).
  if ((a.estado === "recordatorio" || a.estado === "dia_tour") && !horaMila(a.hora) && !corta(a.puntoEncuentro, 200)) return null;
  const c: CuerpoAvisoMila = { negocio: "travel-puzzle", folio, estado: a.estado, telefono, idioma: idiomaCompra(a.idioma) /* REQ-11541 */, viaje };
  const nombre = corta(a.nombre, 60);
  if (nombre) c.nombre = nombre;
  if (a.slug && SLUG.test(a.slug)) c.slug = a.slug;
  if (a.fecha && FECHA.test(a.fecha)) c.fecha = a.fecha;
  const hora = horaMila(a.hora); // REQ-11415
  if (hora) c.hora = hora;
  if (Number.isInteger(a.personas) && a.personas! >= 1 && a.personas! <= 99) c.personas = a.personas!;
  const destino = corta(a.destino, 120);
  if (destino) c.destino = destino;
  if (Number.isInteger(a.plazoHoras) && a.plazoHoras! >= 1 && a.plazoHoras! <= 168) c.plazoHoras = a.plazoHoras;
  if (confirmacion) c.confirmacion = confirmacion;
  const punto = corta(a.puntoEncuentro, 200);
  if (punto) c.puntoEncuentro = punto;
  if (typeof a.cobrado === "boolean") c.cobrado = a.cobrado;
  if (typeof a.liberada === "boolean") c.liberada = a.liberada;
  return c;
}

// REQ-11319: Mila respondió que lo mandó (o que ya lo había mandado) → no hace falta el correo.
export function necesitaCorreo(r: unknown): boolean {
  const x = r as { enviado?: unknown; motivo?: unknown } | null;
  return !(x?.enviado === true || x?.motivo === "duplicado");
}

// REQ-11319: horas que le quedan al operador (para «te avisamos a más tardar en N h»).
export function horasHasta(corteAt: string | null | undefined, ahora: Date): number | undefined {
  const t = corteAt ? Date.parse(corteAt) : NaN;
  if (!Number.isFinite(t)) return undefined;
  const h = Math.ceil((t - ahora.getTime()) / 3_600_000);
  return h >= 1 ? Math.min(h, 168) : undefined;
}

// REQ-12424: «6 días» se lee mejor que «144 h».
const enDias = (h: number, dias: string) => (h >= 72 ? `${Math.ceil(h / 24)} ${dias}` : `${h} h`);

const T = {
  es: {
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" },
    filas: { folio: "Folio", viaje: "Viaje", fecha: "Fecha", hora: "Hora", personas: "Personas", numero: "Confirmación del operador", punto: "Punto de encuentro" },
    recibida: {
      asunto: "Pedimos tu lugar al operador", titulo: "Pedimos tu lugar",
      lead: (n: string, h?: number) => `Hola${n ? ` ${n}` : ""}, ya le pedimos tu lugar al operador y te avisamos en cuanto responda${h ? ` (a más tardar en ${enDias(h, "días")})` : ""}.`,
      nota: "Tu tarjeta solo está retenida: no se hace ningún cargo hasta que el operador confirme, y si no hay lugar, la retención se libera sin cargo.",
    },
    confirmada: {
      asunto: "Tu reserva está confirmada", titulo: "¡Confirmado!",
      lead: (n: string) => `¡Listo${n ? `, ${n}` : ""}! El operador confirmó tu reserva.`,
      cobrado: "Ya se hizo el cargo de lo que estaba retenido en tu tarjeta.",
      nota: "Si te surge cualquier duda del viaje, responde a este correo.",
      // REQ-11371: un solo correo al confirmar y cobrar; con cobroAuto 0, cuándo se cobra.
      asuntoPagado: "Tu reserva está confirmada y pagada", tituloPagado: "¡Confirmado y pagado!",
      cobradoMonto: (m: string) => `Ya se hizo el cargo de ${m} que estaba retenido en tu tarjeta.`,
      cobraAntes: (m: string, f: string) => `El cargo de ${m} que está retenido en tu tarjeta se hace a más tardar el ${f}; te avisamos al hacerlo.`,
      cobraPronto: "El cargo de lo que está retenido en tu tarjeta se hace en los próximos días; te avisamos al hacerlo.",
    },
    rechazada: {
      asunto: "No hubo lugar para tu viaje", titulo: "No hubo lugar",
      lead: (n: string) => `Lo sentimos${n ? `, ${n}` : ""}: el operador no tiene lugar para tu solicitud.`,
    },
    vencida: {
      asunto: "No hubo lugar para tu viaje", titulo: "No hubo respuesta a tiempo",
      lead: (n: string) => `Lo sentimos${n ? `, ${n}` : ""}: el operador no confirmó a tiempo tu solicitud, así que la cancelamos para no dejarte esperando.`,
    },
    sinCargo: "No se te cobra nada: la retención de tu tarjeta se libera sin cargo.",
    sigueRetenida: (f: string) => `No se te cobra nada. Tu tarjeta sigue retenida sin cargo; la liberamos a más tardar el ${f}.`, // REQ-11380
    otra: "Si quieres, te proponemos otra fecha u otra opción: responde a este correo.",
  },
  en: {
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "We build your trip" },
    filas: { folio: "Reference", viaje: "Trip", fecha: "Date", hora: "Time", personas: "People", numero: "Operator confirmation", punto: "Meeting point" },
    recibida: {
      asunto: "We've asked the operator", titulo: "We've asked for your spot",
      lead: (n: string, h?: number) => `Hi${n ? ` ${n}` : ""}, we've asked the operator for your spot and we'll let you know as soon as they reply${h ? ` (within ${enDias(h, "days")} at the latest)` : ""}.`,
      nota: "Your card is only on hold: nothing is charged until the operator confirms, and if there's no space, the hold is released at no charge.",
    },
    confirmada: {
      asunto: "Your booking is confirmed", titulo: "Confirmed!",
      lead: (n: string) => `All set${n ? `, ${n}` : ""}! The operator confirmed your booking.`,
      cobrado: "The amount on hold has now been charged to your card.",
      nota: "If you have any questions about your trip, just reply to this email.",
      asuntoPagado: "Your booking is confirmed and paid", tituloPagado: "Confirmed and paid!",
      cobradoMonto: (m: string) => `The ${m} on hold has now been charged to your card.`,
      cobraAntes: (m: string, f: string) => `The ${m} on hold will be charged to your card by ${f} at the latest; we'll let you know when it is.`,
      cobraPronto: "The amount on hold will be charged to your card in the next few days; we'll let you know when it is.",
    },
    rechazada: {
      asunto: "No availability for your trip", titulo: "No availability",
      lead: (n: string) => `We're sorry${n ? `, ${n}` : ""}: the operator has no space for your request.`,
    },
    vencida: {
      asunto: "No availability for your trip", titulo: "No reply in time",
      lead: (n: string) => `We're sorry${n ? `, ${n}` : ""}: the operator didn't confirm your request in time, so we cancelled it so you're not left waiting.`,
    },
    sinCargo: "You won't be charged anything: the hold on your card is released at no charge.",
    sigueRetenida: (f: string) => `You won't be charged anything. Your card is still on hold at no charge; we'll release it by ${f} at the latest.`, // REQ-11380
    otra: "If you like, we can suggest another date or another option: just reply to this email.",
  },
  // REQ-11539
  pt: {
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Montamos sua viagem" },
    filas: { folio: "Referência", viaje: "Viagem", fecha: "Data", hora: "Horário", personas: "Pessoas", numero: "Confirmação do operador", punto: "Ponto de encontro" },
    recibida: {
      asunto: "Pedimos sua vaga ao operador", titulo: "Pedimos sua vaga",
      lead: (n: string, h?: number) => `Olá${n ? ` ${n}` : ""}, já pedimos sua vaga ao operador e avisaremos assim que ele responder${h ? ` (no máximo em ${enDias(h, "dias")})` : ""}.`,
      nota: "Seu cartão está apenas retido: nada é cobrado até o operador confirmar e, se não houver vaga, a retenção é liberada sem custo.",
    },
    confirmada: {
      asunto: "Sua reserva está confirmada", titulo: "Confirmado!",
      lead: (n: string) => `Pronto${n ? `, ${n}` : ""}! O operador confirmou sua reserva.`,
      cobrado: "O valor retido no seu cartão já foi cobrado.",
      nota: "Se tiver qualquer dúvida sobre a viagem, responda a este e-mail.",
      asuntoPagado: "Sua reserva está confirmada e paga", tituloPagado: "Confirmado e pago!",
      cobradoMonto: (m: string) => `O valor de ${m} retido no seu cartão já foi cobrado.`,
      cobraAntes: (m: string, f: string) => `O valor de ${m} retido no seu cartão será cobrado no máximo em ${f}; avisaremos quando for feito.`,
      cobraPronto: "O valor retido no seu cartão será cobrado nos próximos dias; avisaremos quando for feito.",
    },
    rechazada: {
      asunto: "Não houve vaga para sua viagem", titulo: "Não houve vaga",
      lead: (n: string) => `Sentimos muito${n ? `, ${n}` : ""}: o operador não tem vaga para sua solicitação.`,
    },
    vencida: {
      asunto: "Não houve vaga para sua viagem", titulo: "Sem resposta a tempo",
      lead: (n: string) => `Sentimos muito${n ? `, ${n}` : ""}: o operador não confirmou sua solicitação a tempo, então a cancelamos para você não ficar esperando.`,
    },
    sinCargo: "Você não será cobrado: a retenção do seu cartão é liberada sem custo.",
    sigueRetenida: (f: string) => `Você não será cobrado. Seu cartão continua retido sem custo; vamos liberá-lo no máximo em ${f}.`,
    otra: "Se quiser, propomos outra data ou outra opção: responda a este e-mail.",
  },
  fr: {
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Nous construisons votre voyage" },
    filas: { folio: "Référence", viaje: "Voyage", fecha: "Date", hora: "Heure", personas: "Personnes", numero: "Confirmation de l'opérateur", punto: "Point de rendez-vous" },
    recibida: {
      asunto: "Nous avons demandé votre place à l'opérateur", titulo: "Nous avons demandé votre place",
      lead: (n: string, h?: number) => `Bonjour${n ? ` ${n}` : ""}, nous avons demandé votre place à l'opérateur et nous vous prévenons dès qu'il répond${h ? ` (au plus tard dans ${enDias(h, "jours")})` : ""}.`,
      nota: "Votre carte est seulement bloquée : rien n'est débité avant la confirmation de l'opérateur et, s'il n'y a pas de place, le blocage est levé sans frais.",
    },
    confirmada: {
      asunto: "Votre réservation est confirmée", titulo: "Confirmé !",
      lead: (n: string) => `C'est fait${n ? `, ${n}` : ""} ! L'opérateur a confirmé votre réservation.`,
      cobrado: "Le montant bloqué sur votre carte a été débité.",
      nota: "Pour toute question sur votre voyage, répondez à cet e-mail.",
      asuntoPagado: "Votre réservation est confirmée et payée", tituloPagado: "Confirmé et payé !",
      cobradoMonto: (m: string) => `Les ${m} bloqués sur votre carte ont été débités.`,
      cobraAntes: (m: string, f: string) => `Les ${m} bloqués sur votre carte seront débités au plus tard le ${f} ; nous vous préviendrons.`,
      cobraPronto: "Le montant bloqué sur votre carte sera débité dans les prochains jours ; nous vous préviendrons.",
    },
    rechazada: {
      asunto: "Pas de place pour votre voyage", titulo: "Pas de place",
      lead: (n: string) => `Nous sommes désolés${n ? `, ${n}` : ""} : l'opérateur n'a pas de place pour votre demande.`,
    },
    vencida: {
      asunto: "Pas de place pour votre voyage", titulo: "Pas de réponse à temps",
      lead: (n: string) => `Nous sommes désolés${n ? `, ${n}` : ""} : l'opérateur n'a pas confirmé votre demande à temps, nous l'avons donc annulée pour ne pas vous laisser attendre.`,
    },
    sinCargo: "Rien ne vous est facturé : le blocage de votre carte est levé sans frais.",
    sigueRetenida: (f: string) => `Rien ne vous est facturé. Votre carte reste bloquée sans frais ; nous la libérons au plus tard le ${f}.`,
    otra: "Si vous le souhaitez, nous vous proposons une autre date ou une autre option : répondez à cet e-mail.",
  },
  de: {
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Wir planen Ihre Reise" },
    filas: { folio: "Referenz", viaje: "Reise", fecha: "Datum", hora: "Uhrzeit", personas: "Personen", numero: "Bestätigung des Veranstalters", punto: "Treffpunkt" },
    recibida: {
      asunto: "Wir haben Ihren Platz beim Veranstalter angefragt", titulo: "Wir haben Ihren Platz angefragt",
      lead: (n: string, h?: number) => `Hallo${n ? ` ${n}` : ""}, wir haben Ihren Platz beim Veranstalter angefragt und melden uns, sobald er antwortet${h ? ` (spätestens in ${enDias(h, "Tagen")})` : ""}.`,
      nota: "Ihre Karte ist nur reserviert: Es wird nichts belastet, bis der Veranstalter bestätigt, und wenn kein Platz frei ist, wird die Reservierung kostenlos aufgehoben.",
    },
    confirmada: {
      asunto: "Ihre Buchung ist bestätigt", titulo: "Bestätigt!",
      lead: (n: string) => `Alles erledigt${n ? `, ${n}` : ""}! Der Veranstalter hat Ihre Buchung bestätigt.`,
      cobrado: "Der reservierte Betrag wurde Ihrer Karte belastet.",
      nota: "Bei Fragen zu Ihrer Reise antworten Sie einfach auf diese E-Mail.",
      asuntoPagado: "Ihre Buchung ist bestätigt und bezahlt", tituloPagado: "Bestätigt und bezahlt!",
      cobradoMonto: (m: string) => `Die reservierten ${m} wurden Ihrer Karte belastet.`,
      cobraAntes: (m: string, f: string) => `Die reservierten ${m} werden Ihrer Karte spätestens am ${f} belastet; wir sagen Ihnen Bescheid.`,
      cobraPronto: "Der reservierte Betrag wird Ihrer Karte in den nächsten Tagen belastet; wir sagen Ihnen Bescheid.",
    },
    rechazada: {
      asunto: "Kein Platz für Ihre Reise", titulo: "Kein Platz",
      lead: (n: string) => `Es tut uns leid${n ? `, ${n}` : ""}: Der Veranstalter hat keinen Platz für Ihre Anfrage.`,
    },
    vencida: {
      asunto: "Kein Platz für Ihre Reise", titulo: "Keine rechtzeitige Antwort",
      lead: (n: string) => `Es tut uns leid${n ? `, ${n}` : ""}: Der Veranstalter hat Ihre Anfrage nicht rechtzeitig bestätigt, daher haben wir sie storniert, damit Sie nicht warten müssen.`,
    },
    sinCargo: "Ihnen wird nichts berechnet: Die Reservierung auf Ihrer Karte wird kostenlos aufgehoben.",
    sigueRetenida: (f: string) => `Ihnen wird nichts berechnet. Ihre Karte bleibt kostenlos reserviert; wir geben sie spätestens am ${f} frei.`,
    otra: "Wenn Sie möchten, schlagen wir Ihnen ein anderes Datum oder eine andere Option vor: Antworten Sie einfach auf diese E-Mail.",
  },
  it: {
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Costruiamo il tuo viaggio" },
    filas: { folio: "Riferimento", viaje: "Viaggio", fecha: "Data", hora: "Orario", personas: "Persone", numero: "Conferma dell'operatore", punto: "Punto d'incontro" },
    recibida: {
      asunto: "Abbiamo chiesto il tuo posto all'operatore", titulo: "Abbiamo chiesto il tuo posto",
      lead: (n: string, h?: number) => `Ciao${n ? ` ${n}` : ""}, abbiamo già chiesto il tuo posto all'operatore e ti avvisiamo appena risponde${h ? ` (al massimo entro ${enDias(h, "giorni")})` : ""}.`,
      nota: "La tua carta è solo bloccata: non viene addebitato nulla finché l'operatore non conferma e, se non c'è posto, il blocco viene rilasciato senza costi.",
    },
    confirmada: {
      asunto: "La tua prenotazione è confermata", titulo: "Confermato!",
      lead: (n: string) => `Fatto${n ? `, ${n}` : ""}! L'operatore ha confermato la tua prenotazione.`,
      cobrado: "L'importo bloccato sulla tua carta è stato addebitato.",
      nota: "Se hai qualsiasi dubbio sul viaggio, rispondi a questa e-mail.",
      asuntoPagado: "La tua prenotazione è confermata e pagata", tituloPagado: "Confermato e pagato!",
      cobradoMonto: (m: string) => `I ${m} bloccati sulla tua carta sono stati addebitati.`,
      cobraAntes: (m: string, f: string) => `I ${m} bloccati sulla tua carta verranno addebitati entro il ${f}; ti avvisiamo quando succede.`,
      cobraPronto: "L'importo bloccato sulla tua carta verrà addebitato nei prossimi giorni; ti avvisiamo quando succede.",
    },
    rechazada: {
      asunto: "Nessun posto per il tuo viaggio", titulo: "Nessun posto",
      lead: (n: string) => `Ci dispiace${n ? `, ${n}` : ""}: l'operatore non ha posto per la tua richiesta.`,
    },
    vencida: {
      asunto: "Nessun posto per il tuo viaggio", titulo: "Nessuna risposta in tempo",
      lead: (n: string) => `Ci dispiace${n ? `, ${n}` : ""}: l'operatore non ha confermato la tua richiesta in tempo, quindi l'abbiamo cancellata per non lasciarti in attesa.`,
    },
    sinCargo: "Non ti viene addebitato nulla: il blocco sulla tua carta viene rilasciato senza costi.",
    sigueRetenida: (f: string) => `Non ti viene addebitato nulla. La tua carta resta bloccata senza costi; la liberiamo al massimo entro il ${f}.`,
    otra: "Se vuoi, ti proponiamo un'altra data o un'altra opzione: rispondi a questa e-mail.",
  },
} as const;

// REQ-11539: lo que lleva el mensaje prellenado a Mila según el estado.
const QUIERO = {
  es: ["quiero saber cómo va mi solicitud", "tengo una duda sobre mi viaje", "quiero otra fecha u otra opción"],
  en: ["I'd like to know how my request is going", "I have a question about my trip", "I'd like another date or option"],
  pt: ["quero saber como está minha solicitação", "tenho uma dúvida sobre minha viagem", "quero outra data ou outra opção"],
  fr: ["je veux savoir où en est ma demande", "j'ai une question sur mon voyage", "je voudrais une autre date ou une autre option"],
  de: ["ich möchte wissen, wie es mit meiner Anfrage steht", "ich habe eine Frage zu meiner Reise", "ich möchte ein anderes Datum oder eine andere Option"],
  it: ["voglio sapere come va la mia richiesta", "ho un dubbio sul mio viaggio", "vorrei un'altra data o un'altra opzione"],
} as const;

/**
 * REQ-11319: el correo equivalente al aviso de Mila. null si no hay correo del cliente, o si ya se liberó la retención:
 * settleHold ya le mandó «Liberamos tu tarjeta» (buildReleasedCustomerEmail) y no se duplica.
 */
export function correoRespaldo(a: DatosAviso, logoUrl: string): { to: string; subject: string; html: string; text: string } | null {
  const to = (a.email ?? "").trim();
  if (!to.includes("@")) return null;
  if (a.estado === "recordatorio" || a.estado === "dia_tour" || a.estado === "resena") return null; // REQ-11415
  if ((a.estado === "rechazada" || a.estado === "vencida") && a.liberada) return null;
  const l = idiomaCompra(a.idioma); // REQ-11539
  const t = T[l];
  const n = (a.nombre ?? "").trim().split(/\s+/)[0] ?? "";
  const filas: [string, string][] = [[t.filas.folio, a.folio], [t.filas.viaje, a.viaje]];
  if (a.fecha) filas.push([t.filas.fecha, a.fecha]);
  if (a.hora) filas.push([t.filas.hora, a.hora]);
  if (a.personas) filas.push([t.filas.personas, String(a.personas)]);
  let lead: string; let notas: string[]; let e: { asunto: string; titulo: string };
  if (a.estado === "recibida") { e = t.recibida; lead = t.recibida.lead(n, a.plazoHoras); notas = [t.recibida.nota]; }
  else if (a.estado === "confirmada") {
    // REQ-11371: cobrado → «¡Confirmado y pagado!» con la constancia; sin cobro (cobroAuto 0) → «¡Confirmado!» y cuándo se cobra.
    e = a.cobrado ? { asunto: t.confirmada.asuntoPagado, titulo: t.confirmada.tituloPagado } : t.confirmada; lead = t.confirmada.lead(n);
    if (a.confirmacion) filas.push([t.filas.numero, a.confirmacion]);
    if (a.puntoEncuentro && !a.voucher) filas.push([t.filas.punto, a.puntoEncuentro]);
    if (!a.voucher) filas.push(...filaOperador(a.operador, l)); // REQ-10794: el comprobante (voucher) ya lo nombra
    const monto = a.centavos ? formatMXN(a.centavos) : null;
    const cargo = a.cobrado
      ? (monto ? t.confirmada.cobradoMonto(monto) : t.confirmada.cobrado)
      : a.cobrado === false ? (monto && a.limiteRetencion ? t.confirmada.cobraAntes(monto, a.limiteRetencion) : t.confirmada.cobraPronto) : null;
    notas = [...(cargo ? [cargo] : []), t.confirmada.nota];
  } else { e = t[a.estado]; lead = t[a.estado].lead(n); notas = [!a.liberada && a.limiteRetencion ? t.sigueRetenida(a.limiteRetencion) : t.sinCargo, t.otra]; } // REQ-11380
  // REQ-11360: en «no hubo lugar», el calendario de la misma ficha y 2-3 alternativas de la misma ciudad.
  const alt = a.estado === "rechazada" || a.estado === "vencida" ? bloqueAlternativas(a.alternativas, l) : { html: "", text: [] as string[] };

  // REQ-11372: el comprobante; REQ-11371: la constancia de contratación cuando ya se cobró (NOM-010-TUR, REQ-3523).
  const extra: { html: string; text: string[] }[] = [];
  if (a.estado === "confirmada" && a.voucher) extra.push(armarVoucher(a.voucher, l));
  if (a.estado === "confirmada" && a.cobrado && a.empresa && a.centavos) {
    const c = constanciaContratacion({ ref: a.folio, tripTitle: a.viaje, firstName: n, kind: "total", centavos: a.centavos, logoUrl, fecha: a.fecha ?? null,
      personas: a.personas ? String(a.personas) : undefined, empresa: a.empresa, siteUrl: a.siteUrl ?? undefined }, { confirmada: true });
    if (c) extra.push(c);
  }
  const subject = `Travel Puzzle / ${e.asunto} · ${a.folio}`;
  // REQ-11178 REQ-11389 (PO, 16-12-2026): el botón «Escríbele a Mila por WhatsApp» con el folio, en todos los estados.
  const quiero = QUIERO[l][a.estado === "recibida" ? 0 : a.estado === "confirmada" ? 1 : 2]; // REQ-11539
  const mila = botonMila({ whatsapp: a.whatsapp ?? a.voucher?.whatsapp, lang: l, folio: a.folio, viaje: a.viaje, quiero });
  const { N9, LINE, SOFT } = UI;
  // REQ-11895
  const dt = a.estado === "confirmada" && a.datosHref && a.datosFaltan?.length ? DATOS[l] : null;
  const pide = dt ? dt.texto(a.datosFaltan!.map((k) => l === "de" ? datosCopy(l).campos[k] : datosCopy(l).campos[k].replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())).join(", ")) : "";
  const datos = dt ? `<div data-datos-operador style="margin-top:16px;border:1px solid ${LINE};border-radius:12px;padding:16px">
<p style="margin:0 0 4px;font-size:16px;font-weight:700;color:${N9}">${esc(dt.titulo)}</p>
<p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:${N9}">${esc(pide)}</p>
${kit().primary(a.datosHref!, dt.boton)}
</div>` : "";
  const it = a.estado === "confirmada" ? a.itinerarioHref : null; // REQ-12495
  const tabla = `<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${filas
    .map(([k, v]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:150px">${esc(k)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(v)}</td></tr>`)
    .join("")}</table>`;
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${N9}">${esc(e.titulo)}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(lead)}</p>
${datos}
${tabla}
${it ? `<div style="margin-top:14px">${kit().ghost(it, ETIQUETA_ITINERARIO[l])}</div>` : ""}
${notas.map((x) => `<p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(x)}</p>`).join("\n")}
${extra.map((x) => x.html).join("\n")}
${alt.html}
</td></tr>
${mila.html}`;
  const html = renderShell({ lang: l, subject, preheader: lead, logoUrl, labels: t.labels, body });
  const text = [subject, "", lead, "", ...(dt ? [dt.titulo, pide, `${dt.boton}: ${a.datosHref}`, ""] : []), ...filas.map(([k, v]) => `${k}: ${v}`), ...(it ? [`${ETIQUETA_ITINERARIO[l]}: ${it}`] : []), "", ...notas, ...extra.flatMap((x) => ["", ...x.text]), ...(alt.text.length ? ["", ...alt.text] : []), ...(mila.text ? ["", mila.text] : [])].join("\n");
  return { to, subject, html, text };
}

/**
 * REQ-11335 · Página final de una reserva en línea (Tangol, pago con retención y reserva automática, REQ-10565): ya no
 * «Recibimos tu solicitud… Mila te da seguimiento» sino, como los referentes, «Tu reserva está confirmada» con el número
 * del proveedor, tour, fecha, hora, personas y lo cobrado. Puro: decide la vista con lo que ya hay en la base.
 * - `confirmada`: la reserva con Tangol está CONFIRMED con número y el pago quedó cobrado (`paid`).
 * - `confirmando`: todavía no (el webhook y MakeBooking tardan segundos): la página se recarga sola unas veces.
 * - `pendiente`: pasó el plazo o la reserva quedó en revisión / pendiente del OK del PO: se dice que el pago está
 *   recibido y que la confirmación llega por correo; nunca se promete lo que no está.
 * Sin neto ni comisión (REQ-1543). Fechas sin `Intl` (INC-001).
 */
import { fechaLarga } from "@/tangol/lib/voucher";
import { formatMXN } from "@/payments/lib/email";
import { longDayIn } from "@/cart/lib/copy";

export interface ReservaEnLineaDatos {
  ref: string;
  tripTitle: string;
  optionName: string | null;
  /** AAAA-MM-DD */
  date: string;
  /** HH:MM o "" */
  time: string;
  adults: number;
  children: number;
  infants: number;
  firstName: string;
  /** Reserva con el proveedor (OctoBooking, provider tangol); null = aún no se ha intentado. */
  booking: { status: string; supplierReference: string | null } | null;
  /** Último pago de la solicitud; null = sin pago. */
  payment: { status: string; amountCentavos: number } | null;
}

export type ReservaConfirmadaView =
  | { kind: "confirmada"; title: string; lead: string; rows: [string, string][]; mail: string; back: string }
  | { kind: "confirmando"; title: string; lead: string; folio: string; refreshSeconds: number; nextHref: string; back: string }
  | { kind: "pendiente"; title: string; lead: string; folio: string; back: string };

type Lang = "es" | "en" | "pt" | "fr" | "de" | "it";
const T: Record<Lang, { confirmed: string; confirmedLead: (n: string) => string; confirming: string; confirmingLead: string; pending: string; pendingLead: string; tour: string; option: string; date: string; time: string; people: string; conf: string; paid: string; ref: string; mail: string; back: string; folio: string; adults: (n: number) => string; children: (n: number) => string; infants: (n: number) => string }> = {
  es: { confirmed: "¡Tu reserva está confirmada!", confirmedLead: (n) => `${n}, el operador confirmó tu lugar y el cobro ya se hizo en tu tarjeta.`, confirming: "Confirmando tu lugar…", confirmingLead: "Recibimos tu pago. Estamos confirmando tu lugar con el operador; tarda unos segundos y esta página se actualiza sola.", pending: "Pago recibido", pendingLead: "Tu lugar está pedido al operador. En cuanto confirme te llega el voucher por correo; si algo cambia, te escribimos.", tour: "Tour", option: "Opción", date: "Fecha", time: "Hora de salida", people: "Personas", conf: "Número de confirmación", paid: "Cobrado", ref: "Folio Travel Puzzle", mail: "Te enviamos el voucher a tu correo: preséntalo el día del tour.", back: "Volver al inicio", folio: "Tu folio", adults: (n) => `${n} adulto${n === 1 ? "" : "s"}`, children: (n) => `${n} niño${n === 1 ? "" : "s"}`, infants: (n) => `${n} bebé${n === 1 ? "" : "s"}` },
  en: { confirmed: "Your booking is confirmed!", confirmedLead: (n) => `${n}, the operator confirmed your spot and your card has been charged.`, confirming: "Confirming your spot…", confirmingLead: "We received your payment. We are confirming your spot with the operator; it takes a few seconds and this page refreshes on its own.", pending: "Payment received", pendingLead: "Your spot has been requested from the operator. As soon as it confirms, your voucher arrives by email; if anything changes, we will write to you.", tour: "Tour", option: "Option", date: "Date", time: "Departure time", people: "People", conf: "Confirmation number", paid: "Charged", ref: "Travel Puzzle reference", mail: "We sent the voucher to your email: show it on the day of the tour.", back: "Back to home", folio: "Your reference", adults: (n) => `${n} adult${n === 1 ? "" : "s"}`, children: (n) => `${n} child${n === 1 ? "" : "ren"}`, infants: (n) => `${n} infant${n === 1 ? "" : "s"}` },
  pt: { confirmed: "Sua reserva está confirmada!", confirmedLead: (n) => `${n}, o operador confirmou seu lugar e a cobrança já foi feita no seu cartão.`, confirming: "Confirmando seu lugar…", confirmingLead: "Recebemos seu pagamento. Estamos confirmando seu lugar com o operador; leva alguns segundos e esta página se atualiza sozinha.", pending: "Pagamento recebido", pendingLead: "Seu lugar foi pedido ao operador. Assim que confirmar, o voucher chega por e-mail; se algo mudar, escrevemos para você.", tour: "Tour", option: "Opção", date: "Data", time: "Hora de saída", people: "Pessoas", conf: "Número de confirmação", paid: "Cobrado", ref: "Referência Travel Puzzle", mail: "Enviamos o voucher ao seu e-mail: apresente-o no dia do tour.", back: "Voltar ao início", folio: "Sua referência", adults: (n) => `${n} adulto${n === 1 ? "" : "s"}`, children: (n) => `${n} criança${n === 1 ? "" : "s"}`, infants: (n) => `${n} bebê${n === 1 ? "" : "s"}` },
  fr: { confirmed: "Votre réservation est confirmée !", confirmedLead: (n) => `${n}, l'opérateur a confirmé votre place et votre carte a été débitée.`, confirming: "Confirmation de votre place…", confirmingLead: "Nous avons reçu votre paiement. Nous confirmons votre place auprès de l'opérateur ; cela prend quelques secondes et cette page se met à jour toute seule.", pending: "Paiement reçu", pendingLead: "Votre place a été demandée à l'opérateur. Dès qu'il confirme, votre bon arrive par e-mail ; si quelque chose change, nous vous écrivons.", tour: "Tour", option: "Option", date: "Date", time: "Heure de départ", people: "Personnes", conf: "Numéro de confirmation", paid: "Débité", ref: "Référence Travel Puzzle", mail: "Nous avons envoyé le bon à votre e-mail : présentez-le le jour du tour.", back: "Retour à l'accueil", folio: "Votre référence", adults: (n) => `${n} adulte${n === 1 ? "" : "s"}`, children: (n) => `${n} enfant${n === 1 ? "" : "s"}`, infants: (n) => `${n} bébé${n === 1 ? "" : "s"}` },
  de: { confirmed: "Ihre Buchung ist bestätigt!", confirmedLead: (n) => `${n}, der Veranstalter hat Ihren Platz bestätigt und Ihre Karte wurde belastet.`, confirming: "Ihr Platz wird bestätigt…", confirmingLead: "Wir haben Ihre Zahlung erhalten. Wir bestätigen Ihren Platz beim Veranstalter; das dauert einige Sekunden und diese Seite aktualisiert sich von selbst.", pending: "Zahlung erhalten", pendingLead: "Ihr Platz wurde beim Veranstalter angefragt. Sobald er bestätigt, kommt Ihr Voucher per E-Mail; falls sich etwas ändert, schreiben wir Ihnen.", tour: "Tour", option: "Option", date: "Datum", time: "Abfahrtszeit", people: "Personen", conf: "Bestätigungsnummer", paid: "Belastet", ref: "Travel-Puzzle-Referenz", mail: "Wir haben den Voucher an Ihre E-Mail geschickt: zeigen Sie ihn am Tag der Tour vor.", back: "Zur Startseite", folio: "Ihre Referenz", adults: (n) => `${n} Erwachsene${n === 1 ? "r" : ""}`, children: (n) => `${n} Kind${n === 1 ? "" : "er"}`, infants: (n) => `${n} Kleinkind${n === 1 ? "" : "er"}` },
  it: { confirmed: "La tua prenotazione è confermata!", confirmedLead: (n) => `${n}, l'operatore ha confermato il tuo posto e l'addebito è già stato fatto sulla tua carta.`, confirming: "Stiamo confermando il tuo posto…", confirmingLead: "Abbiamo ricevuto il tuo pagamento. Stiamo confermando il tuo posto con l'operatore; ci vogliono pochi secondi e questa pagina si aggiorna da sola.", pending: "Pagamento ricevuto", pendingLead: "Il tuo posto è stato richiesto all'operatore. Appena conferma, il voucher arriva via e-mail; se qualcosa cambia, ti scriviamo.", tour: "Tour", option: "Opzione", date: "Data", time: "Ora di partenza", people: "Persone", conf: "Numero di conferma", paid: "Addebitato", ref: "Riferimento Travel Puzzle", mail: "Abbiamo inviato il voucher alla tua e-mail: mostralo il giorno del tour.", back: "Torna alla home", folio: "Il tuo riferimento", adults: (n) => `${n} adult${n === 1 ? "o" : "i"}`, children: (n) => `${n} bambin${n === 1 ? "o" : "i"}`, infants: (n) => `${n} neonat${n === 1 ? "o" : "i"}` },
};

const MAX_INTENTOS = 8;
const SEGUNDOS = 4;

const pick = (lang: string): Lang => (lang in T ? (lang as Lang) : "es");

/** ¿Es un intento válido de recarga (1…MAX)? Lo raro vuelve a 1. */
// REQ-11335
export function intentoDeQuery(v: string | undefined): number {
  const n = v !== undefined && /^\d{1,2}$/.test(v) ? Number(v) : 1;
  return n >= 1 && n <= 99 ? n : 1;
}

/** La vista de la página final según lo que hay en la base. */
// REQ-11335
export function reservaConfirmadaView(d: ReservaEnLineaDatos, o: { lang: string; intento: number; thanksPath: string; backHref: string }): ReservaConfirmadaView {
  const t = T[pick(o.lang)];
  const lang = pick(o.lang) === "en" ? "en" : pick(o.lang) === "es" ? "es" : "en";
  const confirmada = d.booking?.status === "CONFIRMED" && !!d.booking.supplierReference && d.payment?.status === "paid";
  if (confirmada) {
    const people = [t.adults(d.adults), d.children > 0 ? t.children(d.children) : "", d.infants > 0 ? t.infants(d.infants) : ""].filter(Boolean).join(", ");
    const rows: [string, string][] = [
      [t.tour, d.tripTitle],
      ...(d.optionName ? [[t.option, d.optionName] as [string, string]] : []),
      [t.date, lang === "es" || pick(o.lang) === "en" ? fechaLarga(d.date, lang) : longDayIn(d.date, pick(o.lang))], // REQ-11428
      ...(/^\d{2}:\d{2}/.test(d.time) ? [[t.time, d.time.slice(0, 5)] as [string, string]] : []),
      [t.people, people],
      [t.conf, d.booking!.supplierReference!],
      [t.paid, formatMXN(d.payment!.amountCentavos)],
      [t.ref, d.ref],
    ];
    return { kind: "confirmada", title: t.confirmed, lead: t.confirmedLead(d.firstName), rows, mail: t.mail, back: t.back };
  }
  const enEspera = !d.booking || d.booking.status === "RESERVING";
  if (enEspera && o.intento < MAX_INTENTOS) {
    return { kind: "confirmando", title: t.confirming, lead: t.confirmingLead, folio: `${t.folio}: ${d.ref}`, refreshSeconds: SEGUNDOS, nextHref: `${o.thanksPath}?folio=${encodeURIComponent(d.ref)}&n=${o.intento + 1}`, back: t.back };
  }
  return { kind: "pendiente", title: t.pending, lead: t.pendingLead, folio: `${t.folio}: ${d.ref}`, back: t.back };
}

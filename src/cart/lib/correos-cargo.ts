/**
 * REQ-11701 (dictamen 21-12-2026, condiciones 3 a 5): los correos del cobro por pieza, en los 6 idiomas del sitio. El
 * español es el texto literal del dictamen y el que rige (LFPC art. 85); los demás son su traducción. Puros.
 */
import { pagoCopyNuevo } from "./pago-copy";
import { cartLang, shortDateIn, type CartLang } from "./copy";

const mxn = (n: number) => `$${n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} MXN`;
type Correo = { asunto: string; texto: string };

export interface DatosAntesDelCobro {
  prestador: string; servicio: string; /** Día del servicio, ISO. */ fecha: string; montoMxn: number; ultimos4: string;
  /** Día en que autorizó, ISO. */ autorizadaEl: string; folio: string; politica: string; urlReserva: string;
}
type F<D> = Record<CartLang, (d: D) => Correo>;
const conFechas = (d: DatosAntesDelCobro, l: CartLang) => ({ ...d, monto: mxn(d.montoMxn), dia: shortDateIn(d.fecha, l), aut: shortDateIn(d.autorizadaEl, l) });

const ANTES: F<ReturnType<typeof conFechas>> = {
  es: (d) => ({ asunto: `${d.prestador} confirmó ${d.servicio}: vamos a cobrar ${d.monto}`,
    texto: `${d.prestador} confirmó tu lugar en ${d.servicio}, ${d.dia}. Haremos el cargo de ${d.monto} a tu tarjeta •••• ${d.ultimos4}, como lo autorizaste el ${d.aut} en tu viaje ${d.folio}. Tu lugar queda firme cuando pase el cargo; te enviaremos el comprobante. Cancelación: ${d.politica}. ¿Algo no está bien? Ver mi reserva: ${d.urlReserva}` }),
  en: (d) => ({ asunto: `${d.prestador} confirmed ${d.servicio}: we are about to charge ${d.monto}`,
    texto: `${d.prestador} confirmed your place on ${d.servicio}, ${d.dia}. We will charge ${d.monto} to your card •••• ${d.ultimos4}, as you authorized on ${d.aut} for your trip ${d.folio}. Your place is final once the charge goes through; we will send you the receipt. Cancellation: ${d.politica}. Something not right? See my booking: ${d.urlReserva}` }),
  pt: (d) => ({ asunto: `${d.prestador} confirmou ${d.servicio}: vamos cobrar ${d.monto}`,
    texto: `${d.prestador} confirmou seu lugar em ${d.servicio}, ${d.dia}. Vamos cobrar ${d.monto} no seu cartão •••• ${d.ultimos4}, como você autorizou em ${d.aut} na sua viagem ${d.folio}. Seu lugar fica garantido quando a cobrança for aprovada; enviaremos o comprovante. Cancelamento: ${d.politica}. Algo não está certo? Ver minha reserva: ${d.urlReserva}` }),
  fr: (d) => ({ asunto: `${d.prestador} a confirmé ${d.servicio} : nous allons débiter ${d.monto}`,
    texto: `${d.prestador} a confirmé votre place pour ${d.servicio}, ${d.dia}. Nous débiterons ${d.monto} sur votre carte •••• ${d.ultimos4}, comme vous l'avez autorisé le ${d.aut} pour votre voyage ${d.folio}. Votre place est définitive une fois le paiement accepté ; nous vous enverrons le reçu. Annulation : ${d.politica}. Un problème ? Voir ma réservation : ${d.urlReserva}` }),
  it: (d) => ({ asunto: `${d.prestador} ha confermato ${d.servicio}: stiamo per addebitare ${d.monto}`,
    texto: `${d.prestador} ha confermato il tuo posto per ${d.servicio}, ${d.dia}. Addebiteremo ${d.monto} sulla tua carta •••• ${d.ultimos4}, come hai autorizzato il ${d.aut} per il tuo viaggio ${d.folio}. Il tuo posto è definitivo quando l'addebito va a buon fine; ti invieremo la ricevuta. Cancellazione: ${d.politica}. Qualcosa non va? Vedi la mia prenotazione: ${d.urlReserva}` }),
  de: (d) => ({ asunto: `${d.prestador} hat ${d.servicio} bestätigt: Wir buchen ${d.monto} ab`,
    texto: `${d.prestador} hat deinen Platz für ${d.servicio}, ${d.dia}, bestätigt. Wir belasten deine Karte •••• ${d.ultimos4} mit ${d.monto}, wie du es am ${d.aut} für deine Reise ${d.folio} autorisiert hast. Dein Platz ist fest, sobald die Zahlung durchgeht; wir senden dir den Beleg. Stornierung: ${d.politica}. Stimmt etwas nicht? Meine Buchung ansehen: ${d.urlReserva}` }),
};

// REQ-11701
export function correoAntesDelCobro(d: DatosAntesDelCobro, idioma?: string | null): Correo {
  const l = cartLang(idioma);
  return ANTES[l](conFechas(d, l));
}

/** Hora límite en Ciudad de México (UTC-6 todo el año): «22 dic 2026, 14:05». Sin `Intl` (INC-001). */
// REQ-11701
export function limiteLegible(limite: Date, l: CartLang): string {
  const t = new Date(limite.getTime() - 6 * 3600_000).toISOString();
  return `${shortDateIn(t, l)}, ${t.slice(11, 16)}`;
}

export interface DatosNoAutorizado { servicio: string; montoMxn: number; limite: Date; urlPago: string }
const NO_AUTORIZADO: F<{ s: string; m: string; lim: string; url: string }> = {
  es: (d) => ({ asunto: `Tu banco no autorizó el cargo por ${d.s}`, texto: `Tu banco no autorizó el cargo de ${d.m} por ${d.s}. No se cobró nada. Para conservar tu lugar, paga aquí antes del ${d.lim} (hora de Ciudad de México): ${d.url}\nLos demás servicios de tu viaje siguen igual.` }),
  en: (d) => ({ asunto: `Your bank did not approve the charge for ${d.s}`, texto: `Your bank did not approve the charge of ${d.m} for ${d.s}. Nothing was charged. To keep your place, pay here before ${d.lim} (Mexico City time): ${d.url}\nThe other services of your trip are not affected.` }),
  pt: (d) => ({ asunto: `Seu banco não autorizou a cobrança de ${d.s}`, texto: `Seu banco não autorizou a cobrança de ${d.m} por ${d.s}. Nada foi cobrado. Para manter seu lugar, pague aqui antes de ${d.lim} (horário da Cidade do México): ${d.url}\nOs outros serviços da sua viagem continuam iguais.` }),
  fr: (d) => ({ asunto: `Votre banque n'a pas autorisé le paiement de ${d.s}`, texto: `Votre banque n'a pas autorisé le paiement de ${d.m} pour ${d.s}. Rien n'a été débité. Pour garder votre place, payez ici avant le ${d.lim} (heure de Mexico) : ${d.url}\nLes autres services de votre voyage ne changent pas.` }),
  it: (d) => ({ asunto: `La tua banca non ha autorizzato l'addebito per ${d.s}`, texto: `La tua banca non ha autorizzato l'addebito di ${d.m} per ${d.s}. Non è stato addebitato nulla. Per mantenere il tuo posto, paga qui entro il ${d.lim} (ora di Città del Messico): ${d.url}\nGli altri servizi del tuo viaggio restano invariati.` }),
  de: (d) => ({ asunto: `Deine Bank hat die Zahlung für ${d.s} nicht genehmigt`, texto: `Deine Bank hat die Zahlung von ${d.m} für ${d.s} nicht genehmigt. Es wurde nichts abgebucht. Um deinen Platz zu behalten, zahle hier vor dem ${d.lim} (Zeit in Mexiko-Stadt): ${d.url}\nDie anderen Leistungen deiner Reise bleiben unverändert.` }),
};

// REQ-11701
export function correoCargoNoAutorizado(d: DatosNoAutorizado, idioma?: string | null): Correo {
  const l = cartLang(idioma);
  return NO_AUTORIZADO[l]({ s: d.servicio, m: mxn(d.montoMxn), lim: limiteLegible(d.limite, l), url: d.urlPago });
}

export interface DatosPieza { servicio: string; prestador: string; fecha: string; montoMxn: number; folio: string; urlReserva: string }
type P = DatosPieza & { m: string; dia: string };

const COBRADO: F<P> = {
  es: (d) => ({ asunto: `Pagado: ${d.servicio}, ${d.m}`, texto: `Se cobraron ${d.m} por ${d.servicio}, ${d.dia}, que opera ${d.prestador}. Tu lugar está confirmado.\nFolio de tu viaje: ${d.folio}. Este correo es tu comprobante.\nSi el prestador pide datos de los viajeros (pasaporte, vuelos), mándalos desde tu reserva: ${d.urlReserva}` }),
  en: (d) => ({ asunto: `Paid: ${d.servicio}, ${d.m}`, texto: `We charged ${d.m} for ${d.servicio}, ${d.dia}, operated by ${d.prestador}. Your place is confirmed.\nTrip reference: ${d.folio}. This email is your receipt.\nIf the provider needs traveler details (passport, flights), send them from your booking: ${d.urlReserva}` }),
  pt: (d) => ({ asunto: `Pago: ${d.servicio}, ${d.m}`, texto: `Cobramos ${d.m} por ${d.servicio}, ${d.dia}, operado por ${d.prestador}. Seu lugar está confirmado.\nCódigo da viagem: ${d.folio}. Este e-mail é o seu comprovante.\nSe o prestador pedir dados dos viajantes (passaporte, voos), envie-os pela sua reserva: ${d.urlReserva}` }),
  fr: (d) => ({ asunto: `Payé : ${d.servicio}, ${d.m}`, texto: `Nous avons débité ${d.m} pour ${d.servicio}, ${d.dia}, opéré par ${d.prestador}. Votre place est confirmée.\nRéférence du voyage : ${d.folio}. Cet e-mail est votre reçu.\nSi le prestataire demande des informations sur les voyageurs (passeport, vols), envoyez-les depuis votre réservation : ${d.urlReserva}` }),
  it: (d) => ({ asunto: `Pagato: ${d.servicio}, ${d.m}`, texto: `Abbiamo addebitato ${d.m} per ${d.servicio}, ${d.dia}, operato da ${d.prestador}. Il tuo posto è confermato.\nCodice del viaggio: ${d.folio}. Questa email è la tua ricevuta.\nSe il fornitore chiede i dati dei viaggiatori (passaporto, voli), inviali dalla tua prenotazione: ${d.urlReserva}` }),
  de: (d) => ({ asunto: `Bezahlt: ${d.servicio}, ${d.m}`, texto: `Wir haben ${d.m} für ${d.servicio}, ${d.dia}, durchgeführt von ${d.prestador}, abgebucht. Dein Platz ist bestätigt.\nReisenummer: ${d.folio}. Diese E-Mail ist dein Beleg.\nWenn der Anbieter Angaben zu den Reisenden braucht (Reisepass, Flüge), sende sie über deine Buchung: ${d.urlReserva}` }),
};
const NO_CONFIRMADA: F<P> = {
  es: (d) => ({ asunto: `${d.prestador} no pudo confirmar ${d.servicio}`, texto: `${d.prestador} no pudo confirmar ${d.servicio}, ${d.dia}. No se cobró nada por este servicio y los demás de tu viaje ${d.folio} siguen igual.\nVer mi reserva: ${d.urlReserva}` }),
  en: (d) => ({ asunto: `${d.prestador} could not confirm ${d.servicio}`, texto: `${d.prestador} could not confirm ${d.servicio}, ${d.dia}. Nothing was charged for this service and the others in your trip ${d.folio} are not affected.\nSee my booking: ${d.urlReserva}` }),
  pt: (d) => ({ asunto: `${d.prestador} não pôde confirmar ${d.servicio}`, texto: `${d.prestador} não pôde confirmar ${d.servicio}, ${d.dia}. Nada foi cobrado por este serviço e os outros da sua viagem ${d.folio} continuam iguais.\nVer minha reserva: ${d.urlReserva}` }),
  fr: (d) => ({ asunto: `${d.prestador} n'a pas pu confirmer ${d.servicio}`, texto: `${d.prestador} n'a pas pu confirmer ${d.servicio}, ${d.dia}. Rien n'a été débité pour ce service et les autres services de votre voyage ${d.folio} ne changent pas.\nVoir ma réservation : ${d.urlReserva}` }),
  it: (d) => ({ asunto: `${d.prestador} non ha potuto confermare ${d.servicio}`, texto: `${d.prestador} non ha potuto confermare ${d.servicio}, ${d.dia}. Non è stato addebitato nulla per questo servizio e gli altri del tuo viaggio ${d.folio} restano invariati.\nVedi la mia prenotazione: ${d.urlReserva}` }),
  de: (d) => ({ asunto: `${d.prestador} konnte ${d.servicio} nicht bestätigen`, texto: `${d.prestador} konnte ${d.servicio}, ${d.dia}, nicht bestätigen. Für diese Leistung wurde nichts abgebucht; die anderen Leistungen deiner Reise ${d.folio} bleiben unverändert.\nMeine Buchung ansehen: ${d.urlReserva}` }),
};
const NO_PAGADA: F<P> = {
  es: (d) => ({ asunto: `Se canceló ${d.servicio}: no se recibió el pago`, texto: `No recibimos el pago de ${d.servicio}, ${d.dia}, en el plazo indicado, así que ese servicio se canceló sin cargo. Los demás de tu viaje ${d.folio} siguen igual.\nVer mi reserva: ${d.urlReserva}` }),
  en: (d) => ({ asunto: `${d.servicio} was cancelled: payment not received`, texto: `We did not receive the payment for ${d.servicio}, ${d.dia}, in time, so that service was cancelled at no charge. The others in your trip ${d.folio} are not affected.\nSee my booking: ${d.urlReserva}` }),
  pt: (d) => ({ asunto: `${d.servicio} foi cancelado: pagamento não recebido`, texto: `Não recebemos o pagamento de ${d.servicio}, ${d.dia}, no prazo indicado, então esse serviço foi cancelado sem custo. Os outros da sua viagem ${d.folio} continuam iguais.\nVer minha reserva: ${d.urlReserva}` }),
  fr: (d) => ({ asunto: `${d.servicio} est annulé : paiement non reçu`, texto: `Nous n'avons pas reçu le paiement de ${d.servicio}, ${d.dia}, dans le délai indiqué ; ce service est donc annulé sans frais. Les autres services de votre voyage ${d.folio} ne changent pas.\nVoir ma réservation : ${d.urlReserva}` }),
  it: (d) => ({ asunto: `${d.servicio} è stato annullato: pagamento non ricevuto`, texto: `Non abbiamo ricevuto il pagamento di ${d.servicio}, ${d.dia}, entro il termine indicato, quindi il servizio è stato annullato senza costi. Gli altri del tuo viaggio ${d.folio} restano invariati.\nVedi la mia prenotazione: ${d.urlReserva}` }),
  de: (d) => ({ asunto: `${d.servicio} wurde storniert: Zahlung nicht eingegangen`, texto: `Die Zahlung für ${d.servicio}, ${d.dia}, ist nicht rechtzeitig eingegangen; diese Leistung wurde kostenlos storniert. Die anderen Leistungen deiner Reise ${d.folio} bleiben unverändert.\nMeine Buchung ansehen: ${d.urlReserva}` }),
};
const PIEZA = { cobrado: COBRADO, no_confirmada: NO_CONFIRMADA, no_pagada: NO_PAGADA } as const;

/** Lo que pasó con una pieza: se cobró (comprobante), el prestador no confirmó o no llegó el pago del enlace. */
// REQ-11701
export function correoDePieza(que: keyof typeof PIEZA, d: DatosPieza, idioma?: string | null): Correo {
  const l = cartLang(idioma);
  return PIEZA[que][l]({ ...d, m: mxn(d.montoMxn), dia: shortDateIn(d.fecha, l) });
}

export interface DatosComprobante {
  folio: string; ultimos4: string; /** ISO */ autorizadaEl: string; totalMxn: number; textoVersion: string; urlReserva: string;
  piezas: { servicio: string; opera: string; fecha: string; montoMxn: number; politica: string }[];
}
type L = { s: string; o: string; d: string; m: string; p: string };
type C = { f: string; u4: string; aut: string; tot: string; v: string; url: string };
const COMPROBANTE: Record<CartLang, { asunto: (f: string) => string; inicio: (c: C) => string; /** REQ-12423 */ fecha: (c: C) => string; quitar: string; linea: (l: L) => string; fin: (c: C) => string[] }> = {
  es: { asunto: (f) => `Tu autorización para el viaje ${f}`,
    fecha: (c) => `Autorización del ${c.aut}, tarjeta •••• ${c.u4}. Al pulsar el botón aceptaste este texto:`, quitar: "Te escribimos antes de cada cobro. Para quitar lo no confirmado o tu tarjeta:",
    inicio: (c) => `Autorizaste el ${c.aut} a Travel Puzzle a cobrar en tu tarjeta •••• ${c.u4} cada servicio de esta lista, una sola vez y solo cuando su prestador lo confirme:`,
    linea: (l) => `- ${l.s} · opera ${l.o} · ${l.d} · ${l.m} · ${l.p}. Se cobra al confirmar el prestador, a más tardar el ${l.d}.`,
    fin: (c) => [`Total máximo: ${c.tot}.`, `Te escribimos antes de cada cobro. Si un prestador no confirma, ese servicio no se cobra. Puedes quitar un servicio sin confirmar, o tu tarjeta, cuando quieras aquí: ${c.url}`, `Folio ${c.f} · texto ${c.v} · idioma es.`] },
  en: { asunto: (f) => `Your authorization for trip ${f}`,
    fecha: (c) => `Authorization of ${c.aut}, card •••• ${c.u4}. By pressing the button you accepted this text:`, quitar: "We email you before each charge. To remove anything unconfirmed or your card:",
    inicio: (c) => `On ${c.aut} you authorized Travel Puzzle to charge your card •••• ${c.u4} for each service on this list, once each and only when its provider confirms it:`,
    linea: (l) => `- ${l.s} · operated by ${l.o} · ${l.d} · ${l.m} · ${l.p}. Charged when the provider confirms, no later than ${l.d}.`,
    fin: (c) => [`Maximum total: ${c.tot}.`, `We email you before each charge. If a provider does not confirm, that service is not charged. You can remove an unconfirmed service, or your card, at any time here: ${c.url}`, `Reference ${c.f} · text ${c.v} · language en. The Spanish text governs.`] },
  pt: { asunto: (f) => `Sua autorização para a viagem ${f}`,
    fecha: (c) => `Autorização de ${c.aut}, cartão •••• ${c.u4}. Ao pressionar o botão você aceitou este texto:`, quitar: "Escrevemos antes de cada cobrança. Para remover o que não foi confirmado ou o seu cartão:",
    inicio: (c) => `Em ${c.aut} você autorizou a Travel Puzzle a cobrar no seu cartão •••• ${c.u4} cada serviço desta lista, uma única vez e somente quando o prestador confirmar:`,
    linea: (l) => `- ${l.s} · operado por ${l.o} · ${l.d} · ${l.m} · ${l.p}. Cobrado quando o prestador confirmar, no máximo em ${l.d}.`,
    fin: (c) => [`Total máximo: ${c.tot}.`, `Escrevemos antes de cada cobrança. Se um prestador não confirmar, esse serviço não é cobrado. Você pode remover um serviço não confirmado, ou o seu cartão, quando quiser aqui: ${c.url}`, `Código ${c.f} · texto ${c.v} · idioma pt. Vale o texto em espanhol.`] },
  fr: { asunto: (f) => `Votre autorisation pour le voyage ${f}`,
    fecha: (c) => `Autorisation du ${c.aut}, carte •••• ${c.u4}. En appuyant sur le bouton, vous avez accepté ce texte :`, quitar: "Nous vous écrivons avant chaque débit. Pour retirer ce qui n'est pas confirmé ou votre carte :",
    inicio: (c) => `Le ${c.aut}, vous avez autorisé Travel Puzzle à débiter votre carte •••• ${c.u4} pour chaque service de cette liste, une seule fois et uniquement lorsque son prestataire le confirme :`,
    linea: (l) => `- ${l.s} · opéré par ${l.o} · ${l.d} · ${l.m} · ${l.p}. Débité à la confirmation du prestataire, au plus tard le ${l.d}.`,
    fin: (c) => [`Total maximum : ${c.tot}.`, `Nous vous écrivons avant chaque débit. Si un prestataire ne confirme pas, ce service n'est pas débité. Vous pouvez retirer un service non confirmé, ou votre carte, à tout moment ici : ${c.url}`, `Référence ${c.f} · texte ${c.v} · langue fr. Le texte espagnol fait foi.`] },
  it: { asunto: (f) => `La tua autorizzazione per il viaggio ${f}`,
    fecha: (c) => `Autorizzazione del ${c.aut}, carta •••• ${c.u4}. Premendo il pulsante hai accettato questo testo:`, quitar: "Ti scriviamo prima di ogni addebito. Per togliere ciò che non è confermato o la tua carta:",
    inicio: (c) => `Il ${c.aut} hai autorizzato Travel Puzzle ad addebitare sulla tua carta •••• ${c.u4} ogni servizio di questo elenco, una sola volta e solo quando il fornitore lo conferma:`,
    linea: (l) => `- ${l.s} · operato da ${l.o} · ${l.d} · ${l.m} · ${l.p}. Addebitato alla conferma del fornitore, al più tardi il ${l.d}.`,
    fin: (c) => [`Totale massimo: ${c.tot}.`, `Ti scriviamo prima di ogni addebito. Se un fornitore non conferma, quel servizio non viene addebitato. Puoi togliere un servizio non confermato, o la tua carta, quando vuoi qui: ${c.url}`, `Codice ${c.f} · testo ${c.v} · lingua it. Fa fede il testo spagnolo.`] },
  de: { asunto: (f) => `Deine Autorisierung für die Reise ${f}`,
    fecha: (c) => `Autorisierung vom ${c.aut}, Karte •••• ${c.u4}. Mit dem Button hast du diesen Text akzeptiert:`, quitar: "Wir schreiben dir vor jeder Abbuchung. Unbestätigtes oder deine Karte entfernst du hier:",
    inicio: (c) => `Am ${c.aut} hast du Travel Puzzle autorisiert, deine Karte •••• ${c.u4} für jede Leistung dieser Liste zu belasten, jeweils einmal und nur, wenn der Anbieter sie bestätigt:`,
    linea: (l) => `- ${l.s} · durchgeführt von ${l.o} · ${l.d} · ${l.m} · ${l.p}. Abbuchung bei Bestätigung durch den Anbieter, spätestens am ${l.d}.`,
    fin: (c) => [`Höchstbetrag: ${c.tot}.`, `Wir schreiben dir vor jeder Abbuchung. Bestätigt ein Anbieter nicht, wird diese Leistung nicht berechnet. Du kannst eine unbestätigte Leistung oder deine Karte jederzeit hier entfernen: ${c.url}`, `Nummer ${c.f} · Text ${c.v} · Sprache de. Maßgeblich ist der spanische Text.`] },
};

/** Condición 5 y cl. CUARTA b) del contrato: piezas, montos y cuándo se cobra cada una. */
// REQ-11701
export function comprobanteAutorizacion(d: DatosComprobante, idioma?: string | null): Correo {
  const l = cartLang(idioma), t = COMPROBANTE[l];
  const c: C = { f: d.folio, u4: d.ultimos4, aut: shortDateIn(d.autorizadaEl, l), tot: mxn(d.totalMxn), v: d.textoVersion, url: d.urlReserva };
  // REQ-12423: con el texto nuevo, «este viaje» en singular o «estos N servicios»; el mismo que el cliente autorizó.
  const nuevo = d.textoVersion === "2026-12-26" ? pagoCopyNuevo(l) : null;
  const inicio = nuevo ? `${t.fecha(c)}\n${d.piezas.length === 1 ? nuevo.autorizaUno : nuevo.autorizaVarios(d.piezas.length)}` : t.inicio(c);
  const fin = nuevo ? [t.fin(c)[0], `${t.quitar} ${c.url}`, t.fin(c)[2]] : t.fin(c);
  return { asunto: t.asunto(d.folio), texto: [inicio, ...d.piezas.map((p) => t.linea({ s: p.servicio, o: p.opera, d: shortDateIn(p.fecha, l), m: mxn(p.montoMxn), p: p.politica })), ...fin].join("\n") };
}

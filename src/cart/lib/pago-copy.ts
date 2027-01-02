/**
 * REQ-11701 (dictamen 21-12-2026, punto 2): textos de «Autorizar y pagar mi viaje» y de «Tu viaje autorizado» en los 6
 * idiomas. El español es el texto literal del dictamen y el que rige (LFPC art. 85); cambiarlo pide otra
 * `TEXTO_AUTORIZACION_VERSION`. Puro: sin `Intl` ni reloj (INC-001).
 */
import type { CartLang } from "./copy";
import type { EstadoPieza, ViajeVista } from "../gestionar-viaje";

export const mxnTexto = (n: number) => `$${n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} MXN`;

export type CodigoError = "datos" | "cambio" | "sin_piezas" | "error";
export interface PagoCopy {
  titulo: string; opera: (p: string) => string; total: string; /** REQ-11619 */ enPesos: string; autoriza: string; rige: string | null; aparte: string; nombre: string; apellidos: string; correo: string; boton: string; enviando: string;
  errores: Record<CodigoError, string>;
  stripe: (folio: string, total: string) => string;
  tuViaje: string; folio: string; tarjeta: (u4: string) => string; ver: string;
  viaje: Record<ViajeVista["estado"], string>; pieza: Record<EstadoPieza, string>;
  datos: string; quitarServicio: string; quitarTarjeta: string; seguroServicio: string; seguroTarjeta: string; siQuitar: string; no: string; errorQuitar: string; actualizar: string;
}

const COPY: Record<CartLang, PagoCopy> = {
  es: {
    titulo: "Pagas una vez y cobramos cada servicio cuando se confirma", opera: (p) => `opera ${p}`, total: "Total máximo",
    enPesos: "Se cobra en pesos mexicanos (MXN). Si tu tarjeta es de otro país, tu banco hace la conversión y puede sumar comisión o impuestos.",
    autoriza: "Al pulsar el botón autorizas a Travel Puzzle a cobrar en tu tarjeta cada servicio de esta lista, por el monto que ves, una sola vez y solo cuando su prestador lo confirme. Te escribimos antes de cada cobro. Si un prestador no confirma, ese servicio no se cobra. Puedes quitar un servicio sin confirmar, o tu tarjeta, cuando quieras desde el enlace de tu reserva o en Mi cuenta. No usaremos tu tarjeta para nada más: la borramos cuando se resuelva el último servicio.",
    rige: null, aparte: "Los demás servicios de tu viaje no entran en este pago; los vemos contigo aparte.",
    nombre: "Tu nombre", apellidos: "Tus apellidos", correo: "Tu correo", boton: "Autorizar y pagar mi viaje", enviando: "Abriendo la página segura de pago…",
    errores: { datos: "Escribe tu nombre, tus apellidos y un correo válido.", cambio: "Tu viaje o un precio cambió. Recarga la página para ver la lista actual antes de autorizar.", sin_piezas: "Ninguno de estos servicios se puede pagar en línea ahora. Escríbenos por WhatsApp.", error: "No pudimos preparar tu pago y no se cobró nada. Intenta de nuevo o escríbenos por WhatsApp." },
    stripe: (f, t) => `Autorizas a Travel Puzzle a cobrar cada servicio de tu viaje ${f}, hasta ${t} en total, cuando su prestador lo confirme. No la usaremos para nada más.`,
    tuViaje: "Tu viaje autorizado", folio: "Folio", tarjeta: (u) => `Tarjeta terminada en ${u}`, ver: "Ver y administrar",
    viaje: { verificando: "Estamos verificando tu tarjeta. Tarda unos segundos.", autorizado: "Tu tarjeta quedó autorizada. Cada servicio se cobra cuando su prestador lo confirme.", tarjeta_quitada: "Quitaste tu tarjeta. Lo que faltaba por confirmar no se cobra.", cerrado: "Este viaje ya no tiene cobros pendientes y tu tarjeta no se usará más." },
    pieza: { pendiente: "Esperando al prestador", cobrando: "Cobro en proceso", cobrado: "Confirmado y pagado", rechazado: "Tu banco no autorizó el cargo: paga con el enlace de tu correo", no_confirmada: "El prestador no confirmó: sin cargo", no_pagada: "Cancelado por falta de pago: sin cargo", quitada: "Quitado: sin cargo", revisar: "Estamos revisando este cobro" },
    datos: "Mandar los datos que pide el prestador",
    quitarServicio: "Quitar servicio", quitarTarjeta: "Quitar tarjeta", seguroServicio: "¿Quitar este servicio? No se cobrará.", seguroTarjeta: "¿Quitar tu tarjeta? Los servicios sin confirmar se cancelan y no se cobran.", siQuitar: "Sí, quitar", no: "No, dejar",
    errorQuitar: "No pudimos hacer el cambio: puede que ya se haya confirmado. Actualiza la página o escríbenos por WhatsApp.", actualizar: "Actualizar",
  },
  en: {
    titulo: "Pay once and we charge each service when it is confirmed", opera: (p) => `operated by ${p}`, total: "Maximum total",
    enPesos: "Charged in Mexican pesos (MXN). If your card is from another country, your bank converts the amount and may add fees or taxes.",
    autoriza: "By pressing the button you authorize Travel Puzzle to charge your card for each service on this list, for the amount you see, once only and only when its provider confirms it. We email you before each charge. If a provider does not confirm, that service is not charged. You can remove an unconfirmed service, or your card, at any time from your booking link or in My account. We will not use your card for anything else: we delete it once the last service is resolved.",
    rige: "The Spanish text governs.", aparte: "The other services of your trip are not part of this payment; we will arrange them with you separately.",
    nombre: "Your first name", apellidos: "Your last name", correo: "Your email", boton: "Authorize and pay for my trip", enviando: "Opening the secure payment page…",
    errores: { datos: "Enter your first name, last name and a valid email.", cambio: "Your trip or a price has changed. Reload the page to see the current list before authorizing.", sin_piezas: "None of these services can be paid online right now. Message us on WhatsApp.", error: "We could not prepare your payment and nothing was charged. Try again or message us on WhatsApp." },
    stripe: (f, t) => `You authorize Travel Puzzle to charge each service of your trip ${f}, up to ${t} in total, when its provider confirms it. We will not use your card for anything else.`,
    tuViaje: "Your authorized trip", folio: "Reference", tarjeta: (u) => `Card ending in ${u}`, ver: "View and manage",
    viaje: { verificando: "We are verifying your card. It takes a few seconds.", autorizado: "Your card is authorized. Each service is charged when its provider confirms it.", tarjeta_quitada: "You removed your card. Anything still unconfirmed will not be charged.", cerrado: "This trip has no pending charges and your card will not be used again." },
    pieza: { pendiente: "Waiting for the provider", cobrando: "Charge in progress", cobrado: "Confirmed and paid", rechazado: "Your bank did not approve the charge: pay with the link in your email", no_confirmada: "The provider did not confirm: no charge", no_pagada: "Cancelled, payment not received: no charge", quitada: "Removed: no charge", revisar: "We are reviewing this charge" },
    datos: "Send the details the provider needs",
    quitarServicio: "Remove service", quitarTarjeta: "Remove card", seguroServicio: "Remove this service? It will not be charged.", seguroTarjeta: "Remove your card? Unconfirmed services are cancelled and not charged.", siQuitar: "Yes, remove", no: "No, keep",
    errorQuitar: "We could not make the change: it may already be confirmed. Refresh the page or message us on WhatsApp.", actualizar: "Refresh",
  },
  pt: {
    titulo: "Você paga uma vez e cobramos cada serviço quando for confirmado", opera: (p) => `operado por ${p}`, total: "Total máximo",
    enPesos: "Cobrado em pesos mexicanos (MXN). Se o seu cartão for de outro país, seu banco faz a conversão e pode somar tarifas ou impostos.",
    autoriza: "Ao pressionar o botão você autoriza a Travel Puzzle a cobrar no seu cartão cada serviço desta lista, pelo valor que você vê, uma única vez e somente quando o prestador confirmar. Escrevemos antes de cada cobrança. Se um prestador não confirmar, esse serviço não é cobrado. Você pode remover um serviço não confirmado, ou o seu cartão, quando quiser pelo link da sua reserva ou em Minha conta. Não usaremos o seu cartão para mais nada: nós o apagamos quando o último serviço for resolvido.",
    rige: "Vale o texto em espanhol.", aparte: "Os outros serviços da sua viagem não entram neste pagamento; combinamos com você à parte.",
    nombre: "Seu nome", apellidos: "Seu sobrenome", correo: "Seu e-mail", boton: "Autorizar e pagar minha viagem", enviando: "Abrindo a página segura de pagamento…",
    errores: { datos: "Digite seu nome, sobrenome e um e-mail válido.", cambio: "Sua viagem ou um preço mudou. Recarregue a página para ver a lista atual antes de autorizar.", sin_piezas: "Nenhum destes serviços pode ser pago on-line agora. Escreva para nós pelo WhatsApp.", error: "Não conseguimos preparar seu pagamento e nada foi cobrado. Tente de novo ou escreva para nós pelo WhatsApp." },
    stripe: (f, t) => `Você autoriza a Travel Puzzle a cobrar cada serviço da sua viagem ${f}, até ${t} no total, quando o prestador confirmar. Não usaremos o cartão para mais nada.`,
    tuViaje: "Sua viagem autorizada", folio: "Código", tarjeta: (u) => `Cartão com final ${u}`, ver: "Ver e administrar",
    viaje: { verificando: "Estamos verificando seu cartão. Leva alguns segundos.", autorizado: "Seu cartão foi autorizado. Cada serviço é cobrado quando o prestador confirmar.", tarjeta_quitada: "Você removeu seu cartão. O que faltava confirmar não será cobrado.", cerrado: "Esta viagem não tem cobranças pendentes e seu cartão não será mais usado." },
    pieza: { pendiente: "Aguardando o prestador", cobrando: "Cobrança em andamento", cobrado: "Confirmado e pago", rechazado: "Seu banco não autorizou a cobrança: pague pelo link do seu e-mail", no_confirmada: "O prestador não confirmou: sem cobrança", no_pagada: "Cancelado por falta de pagamento: sem cobrança", quitada: "Removido: sem cobrança", revisar: "Estamos revisando esta cobrança" },
    datos: "Enviar os dados que o prestador pede",
    quitarServicio: "Remover serviço", quitarTarjeta: "Remover cartão", seguroServicio: "Remover este serviço? Ele não será cobrado.", seguroTarjeta: "Remover seu cartão? Os serviços não confirmados são cancelados e não são cobrados.", siQuitar: "Sim, remover", no: "Não, manter",
    errorQuitar: "Não conseguimos fazer a mudança: talvez já tenha sido confirmado. Atualize a página ou escreva para nós pelo WhatsApp.", actualizar: "Atualizar",
  },
  fr: {
    titulo: "Vous payez une fois et nous débitons chaque service à sa confirmation", opera: (p) => `opéré par ${p}`, total: "Total maximum",
    enPesos: "Débité en pesos mexicains (MXN). Si votre carte vient d’un autre pays, votre banque fait la conversion et peut ajouter des frais ou des taxes.",
    autoriza: "En appuyant sur le bouton, vous autorisez Travel Puzzle à débiter votre carte pour chaque service de cette liste, du montant affiché, une seule fois et uniquement lorsque son prestataire le confirme. Nous vous écrivons avant chaque débit. Si un prestataire ne confirme pas, ce service n'est pas débité. Vous pouvez retirer un service non confirmé, ou votre carte, à tout moment depuis le lien de votre réservation ou dans Mon compte. Nous n'utiliserons votre carte pour rien d'autre : nous la supprimons lorsque le dernier service est réglé.",
    rige: "Le texte espagnol fait foi.", aparte: "Les autres services de votre voyage ne font pas partie de ce paiement ; nous les organisons avec vous séparément.",
    nombre: "Votre prénom", apellidos: "Votre nom", correo: "Votre e-mail", boton: "Autoriser et payer mon voyage", enviando: "Ouverture de la page de paiement sécurisée…",
    errores: { datos: "Saisissez votre prénom, votre nom et un e-mail valide.", cambio: "Votre voyage ou un prix a changé. Rechargez la page pour voir la liste actuelle avant d'autoriser.", sin_piezas: "Aucun de ces services ne peut être payé en ligne pour le moment. Écrivez-nous sur WhatsApp.", error: "Nous n'avons pas pu préparer votre paiement et rien n'a été débité. Réessayez ou écrivez-nous sur WhatsApp." },
    stripe: (f, t) => `Vous autorisez Travel Puzzle à débiter chaque service de votre voyage ${f}, jusqu'à ${t} au total, lorsque son prestataire le confirme. Nous n'utiliserons votre carte pour rien d'autre.`,
    tuViaje: "Votre voyage autorisé", folio: "Référence", tarjeta: (u) => `Carte se terminant par ${u}`, ver: "Voir et gérer",
    viaje: { verificando: "Nous vérifions votre carte. Cela prend quelques secondes.", autorizado: "Votre carte est autorisée. Chaque service est débité lorsque son prestataire le confirme.", tarjeta_quitada: "Vous avez retiré votre carte. Ce qui restait à confirmer ne sera pas débité.", cerrado: "Ce voyage n'a plus de paiement en attente et votre carte ne sera plus utilisée." },
    pieza: { pendiente: "En attente du prestataire", cobrando: "Débit en cours", cobrado: "Confirmé et payé", rechazado: "Votre banque n'a pas autorisé le débit : payez avec le lien reçu par e-mail", no_confirmada: "Le prestataire n'a pas confirmé : aucun débit", no_pagada: "Annulé faute de paiement : aucun débit", quitada: "Retiré : aucun débit", revisar: "Nous vérifions ce débit" },
    datos: "Envoyer les informations demandées par le prestataire",
    quitarServicio: "Retirer le service", quitarTarjeta: "Retirer la carte", seguroServicio: "Retirer ce service ? Il ne sera pas débité.", seguroTarjeta: "Retirer votre carte ? Les services non confirmés sont annulés et ne sont pas débités.", siQuitar: "Oui, retirer", no: "Non, garder",
    errorQuitar: "Nous n'avons pas pu faire la modification : le service est peut-être déjà confirmé. Actualisez la page ou écrivez-nous sur WhatsApp.", actualizar: "Actualiser",
  },
  it: {
    titulo: "Paghi una volta e addebitiamo ogni servizio quando viene confermato", opera: (p) => `operato da ${p}`, total: "Totale massimo",
    enPesos: "Addebitato in pesos messicani (MXN). Se la tua carta è di un altro paese, la tua banca fa la conversione e può aggiungere commissioni o imposte.",
    autoriza: "Premendo il pulsante autorizzi Travel Puzzle ad addebitare sulla tua carta ogni servizio di questo elenco, per l'importo che vedi, una sola volta e solo quando il fornitore lo conferma. Ti scriviamo prima di ogni addebito. Se un fornitore non conferma, quel servizio non viene addebitato. Puoi rimuovere un servizio non confermato, o la tua carta, quando vuoi dal link della tua prenotazione o in Il mio account. Non useremo la tua carta per nient'altro: la eliminiamo quando l'ultimo servizio è definito.",
    rige: "Fa fede il testo in spagnolo.", aparte: "Gli altri servizi del tuo viaggio non rientrano in questo pagamento; li organizziamo con te a parte.",
    nombre: "Il tuo nome", apellidos: "Il tuo cognome", correo: "La tua email", boton: "Autorizza e paga il mio viaggio", enviando: "Apertura della pagina di pagamento sicura…",
    errores: { datos: "Inserisci nome, cognome e un'email valida.", cambio: "Il tuo viaggio o un prezzo è cambiato. Ricarica la pagina per vedere l'elenco attuale prima di autorizzare.", sin_piezas: "Nessuno di questi servizi si può pagare online al momento. Scrivici su WhatsApp.", error: "Non siamo riusciti a preparare il pagamento e non è stato addebitato nulla. Riprova o scrivici su WhatsApp." },
    stripe: (f, t) => `Autorizzi Travel Puzzle ad addebitare ogni servizio del tuo viaggio ${f}, fino a ${t} in totale, quando il fornitore lo conferma. Non useremo la carta per nient'altro.`,
    tuViaje: "Il tuo viaggio autorizzato", folio: "Codice", tarjeta: (u) => `Carta che termina con ${u}`, ver: "Vedi e gestisci",
    viaje: { verificando: "Stiamo verificando la tua carta. Ci vogliono pochi secondi.", autorizado: "La tua carta è autorizzata. Ogni servizio viene addebitato quando il fornitore lo conferma.", tarjeta_quitada: "Hai rimosso la tua carta. Ciò che era ancora da confermare non verrà addebitato.", cerrado: "Questo viaggio non ha addebiti in sospeso e la tua carta non verrà più usata." },
    pieza: { pendiente: "In attesa del fornitore", cobrando: "Addebito in corso", cobrado: "Confermato e pagato", rechazado: "La tua banca non ha autorizzato l'addebito: paga con il link nella tua email", no_confirmada: "Il fornitore non ha confermato: nessun addebito", no_pagada: "Annullato per mancato pagamento: nessun addebito", quitada: "Rimosso: nessun addebito", revisar: "Stiamo verificando questo addebito" },
    datos: "Invia i dati richiesti dal fornitore",
    quitarServicio: "Rimuovi servizio", quitarTarjeta: "Rimuovi carta", seguroServicio: "Rimuovere questo servizio? Non verrà addebitato.", seguroTarjeta: "Rimuovere la tua carta? I servizi non confermati vengono annullati e non addebitati.", siQuitar: "Sì, rimuovi", no: "No, mantieni",
    errorQuitar: "Non siamo riusciti a fare la modifica: potrebbe essere già confermato. Aggiorna la pagina o scrivici su WhatsApp.", actualizar: "Aggiorna",
  },
  de: {
    titulo: "Sie zahlen einmal und wir buchen jede Leistung bei Bestätigung ab", opera: (p) => `durchgeführt von ${p}`, total: "Höchstbetrag gesamt",
    enPesos: "Abbuchung in mexikanischen Pesos (MXN). Wenn Ihre Karte aus einem anderen Land ist, rechnet Ihre Bank um und kann Gebühren oder Steuern aufschlagen.",
    autoriza: "Mit dem Klick auf den Button autorisieren Sie Travel Puzzle, Ihre Karte für jede Leistung dieser Liste mit dem angezeigten Betrag zu belasten, nur einmal und erst, wenn der Anbieter sie bestätigt. Wir schreiben Ihnen vor jeder Abbuchung. Bestätigt ein Anbieter nicht, wird diese Leistung nicht abgebucht. Sie können eine unbestätigte Leistung oder Ihre Karte jederzeit über den Link Ihrer Buchung oder in Mein Konto entfernen. Wir verwenden Ihre Karte für nichts anderes: Wir löschen sie, sobald die letzte Leistung geklärt ist.",
    rige: "Maßgeblich ist der spanische Text.", aparte: "Die anderen Leistungen Ihrer Reise sind nicht Teil dieser Zahlung; wir klären sie separat mit Ihnen.",
    nombre: "Ihr Vorname", apellidos: "Ihr Nachname", correo: "Ihre E-Mail", boton: "Autorisieren und meine Reise bezahlen", enviando: "Die sichere Zahlungsseite wird geöffnet…",
    errores: { datos: "Geben Sie Ihren Vor- und Nachnamen und eine gültige E-Mail ein.", cambio: "Ihre Reise oder ein Preis hat sich geändert. Laden Sie die Seite neu, um die aktuelle Liste vor der Autorisierung zu sehen.", sin_piezas: "Keine dieser Leistungen kann derzeit online bezahlt werden. Schreiben Sie uns auf WhatsApp.", error: "Wir konnten Ihre Zahlung nicht vorbereiten und es wurde nichts abgebucht. Versuchen Sie es erneut oder schreiben Sie uns auf WhatsApp." },
    stripe: (f, t) => `Sie autorisieren Travel Puzzle, jede Leistung Ihrer Reise ${f} bis insgesamt ${t} abzubuchen, wenn der Anbieter sie bestätigt. Wir verwenden die Karte für nichts anderes.`,
    tuViaje: "Ihre autorisierte Reise", folio: "Nummer", tarjeta: (u) => `Karte mit Endziffern ${u}`, ver: "Ansehen und verwalten",
    viaje: { verificando: "Wir prüfen Ihre Karte. Das dauert einige Sekunden.", autorizado: "Ihre Karte ist autorisiert. Jede Leistung wird abgebucht, wenn der Anbieter sie bestätigt.", tarjeta_quitada: "Sie haben Ihre Karte entfernt. Was noch nicht bestätigt war, wird nicht abgebucht.", cerrado: "Für diese Reise stehen keine Abbuchungen mehr aus und Ihre Karte wird nicht mehr verwendet." },
    pieza: { pendiente: "Warten auf den Anbieter", cobrando: "Abbuchung läuft", cobrado: "Bestätigt und bezahlt", rechazado: "Ihre Bank hat die Abbuchung nicht genehmigt: Zahlen Sie über den Link in Ihrer E-Mail", no_confirmada: "Der Anbieter hat nicht bestätigt: keine Abbuchung", no_pagada: "Mangels Zahlung storniert: keine Abbuchung", quitada: "Entfernt: keine Abbuchung", revisar: "Wir prüfen diese Abbuchung" },
    datos: "Vom Anbieter benötigte Angaben senden",
    quitarServicio: "Leistung entfernen", quitarTarjeta: "Karte entfernen", seguroServicio: "Diese Leistung entfernen? Sie wird nicht abgebucht.", seguroTarjeta: "Ihre Karte entfernen? Unbestätigte Leistungen werden storniert und nicht abgebucht.", siQuitar: "Ja, entfernen", no: "Nein, behalten",
    errorQuitar: "Die Änderung war nicht möglich: Vielleicht ist die Leistung schon bestätigt. Aktualisieren Sie die Seite oder schreiben Sie uns auf WhatsApp.", actualizar: "Aktualisieren",
  },
};

/** REQ-12537: el monto se retiene al autorizar. */
const RETIENE: Record<CartLang, string> = {
  es: "Tu banco aparta ese monto ahora; si no se confirma en 6 días, se libera sin cargo.",
  en: "Your bank holds that amount now; if it is not confirmed within 6 days, it is released at no charge.",
  pt: "Seu banco reserva esse valor agora; se não for confirmado em 6 dias, ele é liberado sem cobrança.",
  fr: "Votre banque bloque ce montant maintenant ; sans confirmation sous 6 jours, il est libéré sans débit.",
  it: "La tua banca blocca ora quell'importo; se non viene confermato entro 6 giorni, viene sbloccato senza addebito.",
  de: "Ihre Bank reserviert diesen Betrag jetzt; ohne Bestätigung innerhalb von 6 Tagen wird er kostenlos freigegeben.",
};

// REQ-11701
export const pagoCopy = (lang: CartLang): PagoCopy => COPY[lang];
// REQ-12537
export const avisoRetencion = (lang: CartLang): string => RETIENE[lang];

/**
 * REQ-12423 (tarjeta del PO 26-12-2026, «Sí, así»): con Gran Lujo encendido, un viaje se dice en singular y varios van
 * numerados. Rige con `TEXTO_AUTORIZACION_VERSION_GRAN_LUJO`; el español es el que rige.
 */
export interface PagoCopyNuevo { titulo: string; /* como GetYourGuide y Viator: sin repetir abajo cuándo se cobra */ personas: (n: number) => string; servicio: (i: number, n: number) => string; autorizaUno: string; autorizaVarios: (n: number) => string }
const NUEVO: Record<CartLang, PagoCopyNuevo> = {
  es: { titulo: "Reserva ahora y paga después", personas: (n) => `${n} ${n === 1 ? "persona" : "personas"}`, servicio: (i, n) => `Servicio ${i} de ${n}`,
    autorizaUno: "Al pulsar el botón autorizas a Travel Puzzle a cobrar en tu tarjeta este viaje, por el monto que ves, una sola vez y solo cuando el prestador lo confirme. Si no confirma, no se cobra. Antes puedes quitarlo desde tu reserva o Mi cuenta. Tu tarjeta no se usa para nada más y se borra al terminar.",
    autorizaVarios: (n) => `Al pulsar el botón autorizas a Travel Puzzle a cobrar en tu tarjeta cada uno de estos ${n} servicios, por el monto que ves, una sola vez y solo cuando su prestador lo confirme. El que no se confirme no se cobra. Antes puedes quitarlo desde tu reserva o Mi cuenta. Tu tarjeta no se usa para nada más y se borra al terminar.` },
  en: { titulo: "Reserve now & pay later", personas: (n) => `${n} ${n === 1 ? "traveler" : "travelers"}`, servicio: (i, n) => `Service ${i} of ${n}`,
    autorizaUno: "By pressing the button you authorize Travel Puzzle to charge your card for this trip, for the amount you see, once and only when the provider confirms it. If it is not confirmed, you are not charged. Before that you can remove it from your booking or My account. Your card is not used for anything else and is deleted afterwards.",
    autorizaVarios: (n) => `By pressing the button you authorize Travel Puzzle to charge your card for each of these ${n} services, for the amount you see, once and only when its provider confirms it. Unconfirmed services are not charged. Before that you can remove them from your booking or My account. Your card is not used for anything else and is deleted afterwards.` },
  pt: { titulo: "Reserve agora e pague depois", personas: (n) => `${n} ${n === 1 ? "pessoa" : "pessoas"}`, servicio: (i, n) => `Serviço ${i} de ${n}`,
    autorizaUno: "Ao pressionar o botão você autoriza a Travel Puzzle a cobrar no seu cartão esta viagem, pelo valor que você vê, uma única vez e somente quando o prestador confirmar. Se não confirmar, nada é cobrado. Antes disso você pode removê-la pela sua reserva ou em Minha conta. Seu cartão não é usado para mais nada e é apagado ao final.",
    autorizaVarios: (n) => `Ao pressionar o botão você autoriza a Travel Puzzle a cobrar no seu cartão cada um destes ${n} serviços, pelo valor que você vê, uma única vez e somente quando o prestador confirmar. O que não for confirmado não é cobrado. Antes disso você pode removê-lo pela sua reserva ou em Minha conta. Seu cartão não é usado para mais nada e é apagado ao final.` },
  fr: { titulo: "Réservez maintenant, payez plus tard", personas: (n) => `${n} ${n === 1 ? "personne" : "personnes"}`, servicio: (i, n) => `Service ${i} sur ${n}`,
    autorizaUno: "En appuyant sur le bouton, vous autorisez Travel Puzzle à débiter votre carte pour ce voyage, du montant affiché, une seule fois et uniquement lorsque le prestataire le confirme. S'il ne confirme pas, rien n'est débité. D'ici là, vous pouvez le retirer depuis votre réservation ou Mon compte. Votre carte ne sert à rien d'autre et est supprimée ensuite.",
    autorizaVarios: (n) => `En appuyant sur le bouton, vous autorisez Travel Puzzle à débiter votre carte pour chacun de ces ${n} services, du montant affiché, une seule fois et uniquement lorsque son prestataire le confirme. Un service non confirmé n'est pas débité. D'ici là, vous pouvez le retirer depuis votre réservation ou Mon compte. Votre carte ne sert à rien d'autre et est supprimée ensuite.` },
  de: { titulo: "Jetzt buchen, später bezahlen", personas: (n) => `${n} ${n === 1 ? "Person" : "Personen"}`, servicio: (i, n) => `Leistung ${i} von ${n}`,
    autorizaUno: "Mit dem Button autorisieren Sie Travel Puzzle, Ihre Karte für diese Reise mit dem angezeigten Betrag zu belasten, einmal und nur, wenn der Anbieter sie bestätigt. Ohne Bestätigung wird nichts abgebucht. Bis dahin können Sie sie in Ihrer Buchung oder unter Mein Konto entfernen. Ihre Karte wird für nichts anderes verwendet und danach gelöscht.",
    autorizaVarios: (n) => `Mit dem Button autorisieren Sie Travel Puzzle, Ihre Karte für jede dieser ${n} Leistungen mit dem angezeigten Betrag zu belasten, jeweils einmal und nur, wenn der Anbieter sie bestätigt. Nicht Bestätigtes wird nicht abgebucht. Bis dahin können Sie es in Ihrer Buchung oder unter Mein Konto entfernen. Ihre Karte wird für nichts anderes verwendet und danach gelöscht.` },
  it: { titulo: "Prenota ora e paga dopo", personas: (n) => `${n} ${n === 1 ? "persona" : "persone"}`, servicio: (i, n) => `Servizio ${i} di ${n}`,
    autorizaUno: "Premendo il pulsante autorizzi Travel Puzzle ad addebitare sulla tua carta questo viaggio, per l'importo che vedi, una sola volta e solo quando il fornitore lo conferma. Se non conferma, non viene addebitato nulla. Prima di allora puoi toglierlo dalla prenotazione o da Il mio account. La carta non viene usata per altro e poi viene cancellata.",
    autorizaVarios: (n) => `Premendo il pulsante autorizzi Travel Puzzle ad addebitare sulla tua carta ciascuno di questi ${n} servizi, per l'importo che vedi, una sola volta e solo quando il fornitore lo conferma. Ciò che non è confermato non viene addebitato. Prima di allora puoi toglierlo dalla prenotazione o da Il mio account. La carta non viene usata per altro e poi viene cancellata.` },
};
export const pagoCopyNuevo = (lang: CartLang): PagoCopyNuevo => {
  const c = NUEVO[lang];
  return { ...c, autorizaUno: `${c.autorizaUno} ${RETIENE[lang]}`, autorizaVarios: (n) => `${c.autorizaVarios(n)} ${RETIENE[lang]}` };
};

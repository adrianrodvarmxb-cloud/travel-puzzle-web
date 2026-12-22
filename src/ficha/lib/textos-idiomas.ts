/**
 * REQ-11427 (construye REQ-10638: «Preguntas frecuentes, garantías y términos traducidos en cada idioma con la cláusula
 * del español»). Traducciones de cortesía de los textos con valor legal de la ficha: garantías §L, textos del 17-11,
 * no-show §G, leyenda §K y garantías por proveedor. Mismo patrón que Términos (REQ-10802, PR #1249):
 * - El español es el que obliga (§J, dictamen punto 18). Cada traducción va atada a la huella del español del que salió:
 *   si alguien cambia el español y no rehace la traducción, la huella ya no coincide y se muestra el español.
 * - Donde sale una traducción, el bloque lleva la leyenda §J del idioma (`avisoJ`).
 * Puro.
 */
import { AVISO_J, ENLACE_ESPANOL } from "@/legal/lib/traducciones/aviso";
import { huella } from "@/legal/lib/traducciones/huella";
import type { IdiomaTraducido } from "@/legal/lib/traducciones/tipos";
import { GUARANTEE_1711, GUARANTEE_L } from "./guarantees";
import { NO_SHOW_G } from "@/legal/lib/no-show";
import { FAQ_LEGEND_K } from "./closing-view";
import { PROVIDER_GUARANTEES } from "./provider-guarantees";

type Trad = Record<IdiomaTraducido, string>;

const PROVEEDOR = (id: string, i: number) => PROVIDER_GUARANTEES[id][i].text;

/**
 * [español vigente al traducir, traducciones]. El español se lee de su constante: la huella se calcula de él.
 * Se arma al primer uso (guarantees.ts y closing-view.ts importan este archivo: así no hay ciclo al cargar).
 */
type Fuente = readonly [string, Omit<Trad, "en"> & { en?: string }];
const fuentes = (): readonly Fuente[] => [
  [GUARANTEE_L.tourConCosto, {
    en: "Final price shown upfront in Mexican pesos, with no hidden charges: it is the same amount you are charged, with its equivalent in the operator's currency. Cancellation follows the deadline and conditions shown on this page before you pay. If the operator cancels the activity, we refund 100 % of what you paid to Travel Puzzle.",
    pt: "Preço final à vista em pesos mexicanos, sem custos ocultos: é o mesmo valor cobrado, com o equivalente na moeda do operador. O cancelamento segue o prazo e as condições que você vê nesta página antes de pagar. Se o operador cancelar a atividade, reembolsamos 100 % do valor pago à Travel Puzzle.",
    fr: "Prix final affiché en pesos mexicains, sans frais cachés : c'est le montant débité, avec son équivalent dans la devise de l'opérateur. L'annulation suit le délai et les conditions affichés sur cette fiche avant le paiement. Si l'opérateur annule l'activité, nous vous remboursons 100 % de ce que vous avez payé à Travel Puzzle.",
    it: "Prezzo finale in vista in pesos messicani, senza costi nascosti: è lo stesso importo addebitato, con il suo equivalente nella valuta dell'operatore. La cancellazione segue il termine e le condizioni che vedi in questa scheda prima di pagare. Se l'operatore cancella l'attività, ti rimborsiamo il 100 % di quanto pagato a Travel Puzzle.",
    de: "Endpreis auf einen Blick in mexikanischen Pesos, ohne versteckte Kosten: Es ist der Betrag, der belastet wird, mit dem Gegenwert in der Währung des Veranstalters. Für die Stornierung gelten die Frist und die Bedingungen, die Sie auf dieser Seite vor der Zahlung sehen. Sagt der Veranstalter die Aktivität ab, erstatten wir 100 % dessen, was Sie an Travel Puzzle gezahlt haben.",
  }],
  [GUARANTEE_L.boletos, {
    en: "Your ticket arrives by email with an access code. If the operator cannot issue it due to lack of availability, we refund 100 % of what you paid to Travel Puzzle.",
    pt: "Seu ingresso chega por e-mail com código de acesso. Se o operador não puder emiti-lo por falta de disponibilidade, reembolsamos 100 % do valor pago à Travel Puzzle.",
    fr: "Votre billet arrive par e-mail avec un code d'accès. Si l'opérateur ne peut pas l'émettre faute de disponibilité, nous vous remboursons 100 % de ce que vous avez payé à Travel Puzzle.",
    it: "Il tuo biglietto arriva via e-mail con un codice di accesso. Se l'operatore non può emetterlo per mancanza di disponibilità, ti rimborsiamo il 100 % di quanto pagato a Travel Puzzle.",
    de: "Ihr Ticket kommt per E-Mail mit einem Zugangscode. Kann der Veranstalter es mangels Verfügbarkeit nicht ausstellen, erstatten wir 100 % dessen, was Sie an Travel Puzzle gezahlt haben.",
  }],
  [GUARANTEE_L.circuito, {
    en: "Detailed quote with no hidden charges. Each experience is operated by its provider under its own terms and conditions, which you can see before paying. Changes and cancellations follow each provider's conditions.",
    pt: "Orçamento detalhado sem custos ocultos. Cada experiência é operada pelo seu fornecedor segundo os próprios termos e condições, que você pode ver antes de pagar. Alterações e cancelamentos conforme as condições de cada fornecedor.",
    fr: "Devis détaillé sans frais cachés. Chaque expérience est opérée par son prestataire selon ses propres conditions générales, consultables avant le paiement. Modifications et annulations selon les conditions de chaque prestataire.",
    it: "Preventivo dettagliato senza costi nascosti. Ogni esperienza è gestita dal suo fornitore secondo i propri termini e condizioni, che puoi consultare prima di pagare. Modifiche e cancellazioni secondo le condizioni di ciascun fornitore.",
    de: "Detailliertes Angebot ohne versteckte Kosten. Jedes Erlebnis wird von seinem Anbieter nach dessen eigenen Geschäftsbedingungen durchgeführt, die Sie vor der Zahlung einsehen können. Änderungen und Stornierungen richten sich nach den Bedingungen des jeweiligen Anbieters.",
  }],
  [GUARANTEE_L.afiliado, {
    en: "You book and pay directly with Kiwitaxi under its own policies and cancellation terms; Travel Puzzle offers informational support to contact the provider if any issue arises.",
    pt: "Você reserva e paga diretamente com a Kiwitaxi, segundo as políticas e os termos de cancelamento dela; a Travel Puzzle oferece apoio informativo para contatar o fornecedor se surgir algum problema.",
    fr: "Vous réservez et payez directement auprès de Kiwitaxi, selon ses propres politiques et conditions d'annulation ; Travel Puzzle vous apporte une aide informative pour contacter le prestataire en cas d'incident.",
    it: "Prenoti e paghi direttamente con Kiwitaxi secondo le sue politiche e condizioni di cancellazione; Travel Puzzle ti offre supporto informativo per contattare il fornitore in caso di problemi.",
    de: "Sie buchen und bezahlen direkt bei Kiwitaxi nach deren eigenen Richtlinien und Stornobedingungen; Travel Puzzle unterstützt Sie mit Informationen, um den Anbieter bei Problemen zu kontaktieren.",
  }],
  [GUARANTEE_1711.freeTour, {
    en: "You book for free and cancel at no cost any time before it starts. If the guide can't run the tour, we let you know and suggest another date.",
    pt: "Você reserva grátis e cancela sem custo até antes de começar. Se o guia não puder fazer o tour, avisamos você e propomos outra data.",
    fr: "Vous réservez gratuitement et annulez sans frais jusqu'au début. Si le guide ne peut pas assurer le tour, nous vous prévenons et vous proposons une autre date.",
    it: "Prenoti gratis e cancelli senza costi fino a prima dell'inizio. Se la guida non può fare il tour, ti avvisiamo e ti proponiamo un'altra data.",
    de: "Sie buchen kostenlos und stornieren kostenfrei bis kurz vor Beginn. Kann der Guide die Tour nicht durchführen, sagen wir Ihnen Bescheid und schlagen einen anderen Termin vor.",
  }],
  [GUARANTEE_1711.excursion, {
    en: "Meeting point and time confirmed by email 48 h before and on the day. If you need anything earlier, message us on WhatsApp.",
    pt: "Ponto de encontro e horário confirmados por e-mail 48 h antes e no mesmo dia. Se precisar de algo antes, fale conosco pelo WhatsApp.",
    fr: "Point de rendez-vous et horaire confirmés par e-mail 48 h avant et le jour même. Si vous avez besoin de quelque chose avant, écrivez-nous sur WhatsApp.",
    it: "Punto d'incontro e orario confermati via e-mail 48 ore prima e il giorno stesso. Se ti serve qualcosa prima, scrivici su WhatsApp.",
    de: "Treffpunkt und Uhrzeit werden 48 Stunden vorher und am selben Tag per E-Mail bestätigt. Wenn Sie vorher etwas brauchen, schreiben Sie uns über WhatsApp.",
  }],
  [NO_SHOW_G, {
    en: "The user must arrive at the meeting point with the exact advance notice stated in their booking confirmation, carrying valid official ID and their voucher. Failure to appear, a delay beyond the tolerance expressly stated on the service listing, lack of the required immigration or health documents, or voluntarily leaving the activity once started will be considered a no-show and a cancellation charge of 100 % of the amount paid will apply, with no right to a refund or rescheduling, provided that this penalty was stated on the service listing before purchase.",
    pt: "O usuário deverá se apresentar no ponto de encontro com a antecedência exata indicada na confirmação da reserva, portando documento oficial de identidade válido e seu comprovante. Em caso de não comparecimento, atraso superior à tolerância expressamente indicada na página do serviço, falta da documentação migratória ou sanitária exigida ou abandono voluntário da atividade depois de iniciada, será considerado no-show (não comparecimento) e será aplicada a cobrança por cancelamento de 100 % do valor pago, sem direito a reembolso nem reagendamento, desde que essa penalidade tenha sido informada na página do serviço antes da compra.",
    fr: "L'utilisateur doit se présenter au point de rendez-vous avec l'avance exacte indiquée dans sa confirmation de réservation, muni d'une pièce d'identité officielle en cours de validité et de son justificatif. En cas d'absence, de retard supérieur à la tolérance expressément indiquée sur la fiche du service, de défaut des documents migratoires ou sanitaires requis, ou d'abandon volontaire de l'activité une fois commencée, il sera considéré comme no-show (non-présentation) et des frais d'annulation de 100 % du montant payé s'appliqueront, sans droit à remboursement ni report, à condition que cette pénalité ait été indiquée sur la fiche du service avant l'achat.",
    it: "L'utente dovrà presentarsi al punto d'incontro con l'anticipo esatto indicato nella conferma di prenotazione, munito di un documento d'identità ufficiale valido e del proprio voucher. In caso di mancata presentazione, ritardo superiore alla tolleranza espressamente indicata nella scheda del servizio, mancanza della documentazione migratoria o sanitaria richiesta o abbandono volontario dell'attività una volta iniziata, si considererà no-show (mancata presentazione) e si applicherà una penale di cancellazione pari al 100 % dell'importo pagato, senza diritto a rimborso né riprogrammazione, purché tale penale sia stata indicata nella scheda del servizio prima dell'acquisto.",
    de: "Der Nutzer muss sich mit dem in seiner Buchungsbestätigung genau angegebenen Vorlauf am Treffpunkt einfinden und einen gültigen amtlichen Ausweis sowie seinen Beleg mitführen. Bei Nichterscheinen, einer Verspätung über die auf der Leistungsseite ausdrücklich angegebene Toleranz hinaus, fehlenden erforderlichen Einreise- oder Gesundheitsdokumenten oder dem freiwilligen Abbruch der Aktivität nach deren Beginn gilt dies als No-Show (Nichterscheinen), und es fällt eine Stornogebühr von 100 % des gezahlten Betrags an, ohne Anspruch auf Erstattung oder Umbuchung, sofern diese Gebühr vor dem Kauf auf der Leistungsseite angegeben war.",
  }],
  [FAQ_LEGEND_K, {
    en: "The information summarised here is for guidance only; the exact conditions, final schedules and cancellation rules that apply to your booking are those set out on the specific service listing, in your confirmation and in our Terms and Conditions.",
    pt: "As informações aqui resumidas têm caráter orientativo; as condições exatas, os horários definitivos e as regras de cancelamento aplicáveis à sua reserva são os estabelecidos na página específica do serviço, na sua confirmação e nos nossos Termos e Condições.",
    fr: "Les informations résumées ici sont données à titre indicatif ; les conditions exactes, les horaires définitifs et les règles d'annulation applicables à votre réservation sont ceux indiqués sur la fiche du service, dans votre confirmation et dans nos Conditions générales.",
    it: "Le informazioni qui riassunte hanno carattere orientativo; le condizioni esatte, gli orari definitivi e le regole di cancellazione applicabili alla tua prenotazione sono quelli indicati nella scheda specifica del servizio, nella tua conferma e nei nostri Termini e Condizioni.",
    de: "Die hier zusammengefassten Informationen dienen nur zur Orientierung; maßgeblich für Ihre Buchung sind die genauen Bedingungen, endgültigen Zeiten und Stornoregeln auf der jeweiligen Leistungsseite, in Ihrer Bestätigung und in unseren Allgemeinen Geschäftsbedingungen.",
  }],
  // Garantías por proveedor: el inglés ya vive en su tabla (provider-guarantees.ts); aquí pt/fr/it/de.
  [PROVEEDOR("ag-tas", 0).es, {
    en: PROVEEDOR("ag-tas", 0).en,
    pt: "Para confirmar, o operador pede um depósito não reembolsável de 30 % a 50 % do total, conforme a antecedência e os serviços; o restante é pago pelo menos 30 dias antes da viagem.",
    fr: "Pour confirmer, l'opérateur demande un acompte non remboursable de 30 % à 50 % du total, selon l'anticipation et les services ; le solde se paie au moins 30 jours avant le voyage.",
    it: "Per confermare, l'operatore richiede un acconto non rimborsabile tra il 30 % e il 50 % del totale, in base all'anticipo e ai servizi; il saldo si paga almeno 30 giorni prima del viaggio.",
    de: "Zur Bestätigung verlangt der Veranstalter eine nicht erstattungsfähige Anzahlung von 30 % bis 50 % des Gesamtbetrags, je nach Vorlauf und Leistungen; der Rest ist spätestens 30 Tage vor der Reise fällig.",
  }],
  [PROVEEDOR("ag-tas", 1).es, {
    en: PROVEEDOR("ag-tas", 1).en,
    pt: "Cancelamento por escrito: até 30 dias antes, cobra-se 30 % do total; de 15 a 29 dias, 70 %; com menos de 15 dias, 100 %.",
    fr: "Annulation par écrit : jusqu'à 30 jours avant, 30 % du total est facturé ; de 15 à 29 jours, 70 % ; à moins de 15 jours, 100 %.",
    it: "Cancellazione per iscritto: fino a 30 giorni prima si addebita il 30 % del totale; da 15 a 29 giorni, il 70 %; con meno di 15 giorni, il 100 %.",
    de: "Schriftliche Stornierung: bis 30 Tage vorher werden 30 % des Gesamtbetrags berechnet; 15 bis 29 Tage vorher 70 %; weniger als 15 Tage vorher 100 %.",
  }],
  [PROVEEDOR("ag-tas", 2).es, {
    en: PROVEEDOR("ag-tas", 2).en,
    pt: "Se o operador cancelar ou mudar o essencial da viagem (força maior ou grupo mínimo não atingido), você escolhe entre o reembolso do valor pago ou aceitar as mudanças.",
    fr: "Si l'opérateur annule ou modifie l'essentiel du voyage (force majeure ou groupe minimum non atteint), vous choisissez entre le remboursement des sommes versées ou l'acceptation des changements.",
    it: "Se l'operatore cancella o modifica gli elementi essenziali del viaggio (forza maggiore o gruppo minimo non raggiunto), scegli tra il rimborso di quanto versato o l'accettazione delle modifiche.",
    de: "Sagt der Veranstalter die Reise ab oder ändert er Wesentliches (höhere Gewalt oder Mindestteilnehmerzahl nicht erreicht), wählen Sie zwischen der Erstattung des Gezahlten oder der Annahme der Änderungen.",
  }],
  [PROVEEDOR("ag-tas", 3).es, {
    en: PROVEEDOR("ag-tas", 3).en,
    pt: "Qualquer problema no destino deve ser comunicado por escrito ao operador nas primeiras 24 horas, para que ele possa resolvê-lo na hora.",
    fr: "Tout incident sur place doit être signalé par écrit à l'opérateur dans les 24 premières heures afin qu'il puisse le résoudre immédiatement.",
    it: "Qualsiasi problema a destinazione va comunicato per iscritto all'operatore entro le prime 24 ore, così che possa risolverlo sul momento.",
    de: "Probleme vor Ort sind dem Veranstalter innerhalb der ersten 24 Stunden schriftlich zu melden, damit er sie sofort lösen kann.",
  }],
  [PROVEEDOR("ag-fch", 0).es, {
    en: PROVEEDOR("ag-fch", 0).en,
    pt: "Reembolso de 100 %, 90 %, 80 %, 70 % ou 50 % se você cancelar com 46, 30, 17, 11 ou 3 dias de antecedência; sem reembolso com menos de 3 dias.",
    fr: "Remboursement de 100 %, 90 %, 80 %, 70 % ou 50 % selon que vous annulez 46, 30, 17, 11 ou 3 jours à l'avance ; aucun remboursement à moins de 3 jours.",
    it: "Rimborso del 100 %, 90 %, 80 %, 70 % o 50 % se cancelli con 46, 30, 17, 11 o 3 giorni di anticipo; nessun rimborso con meno di 3 giorni.",
    de: "Erstattung von 100 %, 90 %, 80 %, 70 % oder 50 %, je nachdem, ob Sie 46, 30, 17, 11 oder 3 Tage vorher stornieren; keine Erstattung bei weniger als 3 Tagen.",
  }],
  [PROVEEDOR("ag-fch", 1).es, {
    en: PROVEEDOR("ag-fch", 1).en,
    pt: "O operador não altera as tarifas contratadas, exceto por variação do câmbio USD/RMB ou reservas de última hora.",
    fr: "L'opérateur ne modifie pas les tarifs contractés, sauf variation du taux de change USD/RMB ou réservations de dernière minute.",
    it: "L'operatore non modifica le tariffe contrattate, salvo variazioni del cambio USD/RMB o prenotazioni dell'ultimo minuto.",
    de: "Der Veranstalter ändert die vereinbarten Preise nicht, außer bei Schwankungen des Wechselkurses USD/RMB oder bei Last-Minute-Buchungen.",
  }],
  [PROVEEDOR("ag-bbt", 0).es, {
    en: PROVEEDOR("ag-bbt", 0).en,
    pt: "Se você cancelar a tempo, reembolsamos o total que você pagou, em pesos mexicanos, assim que o operador nos devolver o pagamento.",
    fr: "Si vous annulez à temps, nous vous remboursons la totalité de ce que vous avez payé, en pesos mexicains, dès que l'opérateur nous restitue le paiement.",
    it: "Se cancelli in tempo, ti rimborsiamo tutto quello che hai pagato, in pesos messicani, non appena l'operatore ci restituisce il pagamento.",
    de: "Wenn Sie rechtzeitig stornieren, erstatten wir Ihnen den gesamten gezahlten Betrag in mexikanischen Pesos, sobald der Veranstalter uns die Zahlung zurückerstattet.",
  }],
];

let tabla: ReadonlyMap<string, Partial<Trad>> | null = null;
const TABLA = (): ReadonlyMap<string, Partial<Trad>> => (tabla ??= new Map(fuentes().map(([es, t]) => [huella(es), t])));

export const IDIOMAS_TRADUCIDOS_FICHA: readonly IdiomaTraducido[] = ["en", "pt", "fr", "de", "it"];
const esTraducido = (lang: string): lang is IdiomaTraducido => (IDIOMAS_TRADUCIDOS_FICHA as readonly string[]).includes(lang);

/** El texto en el idioma pedido, si hay traducción del español vigente; si no, el español (el que obliga). */
// REQ-11427
export function textoLegalEn(es: string, lang: string): { text: string; lang: string; traducido: boolean } {
  if (esTraducido(lang)) {
    const t = TABLA().get(huella(es))?.[lang];
    if (t) return { text: t, lang, traducido: true };
  }
  return { text: es, lang: "es", traducido: false };
}

export interface AvisoJView { lang: IdiomaTraducido; text: string; enlace: string; href: string }

/** Leyenda §J del idioma (texto literal del dictamen, ya traducido en REQ-10802), con enlace a la versión en español. */
// REQ-11427
export function avisoJ(lang: string, href: string): AvisoJView | null {
  if (!esTraducido(lang)) return null;
  return { lang, text: AVISO_J[lang], enlace: ENLACE_ESPANOL[lang], href };
}

/** Textos con valor legal cuyo español cambió sin rehacer su traducción (la prueba exige que no haya). */
// REQ-11427
export function traduccionesFaltantes(): string[] {
  return fuentes().flatMap(([es, t]) => IDIOMAS_TRADUCIDOS_FICHA.filter((l) => !t[l]?.trim()).map((l) => `${es.slice(0, 40)}… (${l})`));
}

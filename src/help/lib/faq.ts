/**
 * Centro de ayuda (/ayuda). Funciones puras: preguntas, búsqueda e interruptor.
 * Las respuestas salen de los T&C del sitio y describen el sitio con reservas y cancelación en línea
 * encendidas, por eso la página solo se muestra con BOOKINGS_ENABLED="true" (gates, nov 2026).
 */
import { LEGAL_PATHS } from "@/legal/lib/labels";

export const HELP_PATH = "/ayuda";

/** Mismo interruptor que las reservas en línea. */
export function isHelpVisible(bookingsEnabled: string | undefined): boolean {
  return bookingsEnabled === "true";
}

export interface FaqItem {
  id: string;
  q: string;
  a: string;
  /** Palabras extra para el buscador (no se muestran). */
  tags?: string;
  link?: { href: string; label: string };
}

export interface FaqTopic {
  id: string;
  title: string;
  items: FaqItem[];
}

const ES: FaqTopic[] = [
  {
    id: "reservar",
    title: "Reservar",
    items: [
      {
        id: "como-reservar",
        tags: "reserva reservacion booking",
        q: "¿Cómo reservo un tour?",
        a: "En la ficha del tour eliges la fecha, el horario y el número de personas, y llenas tus datos. La confirmación te llega por correo con un enlace para consultar, modificar o cancelar tu reserva. Si prefieres, Mila, nuestra asistente con IA, te ayuda por WhatsApp.",
      },
      {
        id: "gratis",
        tags: "free propina tip",
        q: "¿Cómo funciona un free tour?",
        a: "Reservar no cuesta nada. Al terminar, le das al guía lo que consideres justo según tu experiencia; es voluntario y se entrega directamente al guía, en efectivo. Como referencia: en Europa €10 a €15 por persona (€20 o más si fue excepcional); en Estados Unidos y Canadá $10 a $20 USD; en Latinoamérica el equivalente a $5 a $10 USD en moneda local. Lleva billetes chicos o cambio.",
      },
      {
        id: "pago",
        tags: "precio pago price payment",
        q: "¿Cómo se pagan los tours con costo?",
        a: "El precio, la forma de pago y la política de cancelación se muestran en cada tour antes de reservar, y vienen también en tu confirmación.",
      },
    ],
  },
  {
    id: "cambios",
    title: "Cancelar y cambios",
    items: [
      {
        id: "cancelar",
        tags: "cancelacion cancellation reembolso refund modificar cambiar change",
        q: "¿Puedo cancelar o cambiar mi reserva?",
        a: "Sí, desde el enlace de tu correo de confirmación. Los tours sin costo se cancelan sin cargo en cualquier momento antes del tour. Los tours con costo, salvo que el tour indique otra cosa, se cancelan con reembolso hasta 24 h antes del inicio; con menos de 24 h no hay reembolso.",
      },
      {
        id: "no-llego",
        tags: "retraso tarde late no show cargo",
        q: "¿Qué pasa si llego tarde o no me presento?",
        a: "Preséntate puntual en el punto de encuentro: si no, el prestador puede negarte el acceso sin reembolso. En los tours con costo, no presentarte puede generar el cargo que el tour indique antes de reservar.",
      },
      {
        id: "reventa",
        tags: "revender regalar resell",
        q: "¿Puedo revender mi reserva?",
        a: "No. Las reservas son para uso personal tuyo y de tus acompañantes; las reservas revendidas pueden cancelarse.",
      },
    ],
  },
  {
    id: "dia-del-tour",
    title: "El día del tour",
    items: [
      {
        id: "que-llevar",
        tags: "llevar requisitos bring",
        q: "¿Qué tengo que llevar?",
        a: "Lo que indique cada tour, como identificación, vestimenta adecuada o edad mínima. Si tienes dudas, pregúntale a Mila por WhatsApp.",
      },
    ],
  },
  // REQ-12394: página de ayuda del conector (/ayuda#asistentes), la piden los directorios de asistentes.
  {
    id: "asistentes",
    title: "Asistentes de IA",
    items: [
      {
        id: "buscar-con-ia",
        tags: "claude chatgpt ia ai conector connector mcp",
        q: "¿Puedo buscar experiencias desde un asistente de IA?",
        a: "Sí, desde Claude. En la configuración de conectores, agrega un conector personalizado con esta dirección: https://travelpuzzle.com.mx/api/mcp. No pide iniciar sesión. Después pregúntale, por ejemplo: «Busca en Travel Puzzle excursiones al glaciar Perito Moreno», «circuitos por China» o «qué incluye este tour». Te muestra precio, duración y el enlace a cada experiencia, donde reservas.",
      },
      {
        id: "datos-ia",
        tags: "claude chatgpt ia ai privacidad privacy",
        q: "¿Qué datos reciben si uso un asistente de IA?",
        a: "Lo que el asistente busca, como el destino o el tipo de viaje. Por esa vía no te pedimos nombre, correo ni datos de pago, y no se reserva ni se cobra nada. Si algo no funciona, escríbenos a info@travelpuzzle.com.mx.",
      },
    ],
  },
  {
    id: "contacto",
    title: "Contacto y datos",
    items: [
      {
        id: "contacto",
        tags: "telefono whatsapp correo email horario phone",
        q: "¿Cómo los contacto?",
        a: "Por WhatsApp o en info@travelpuzzle.com.mx, de 10:00 a 14:00 y de 16:00 a 20:00 horas. Toda la comunicación sobre tus reservas es con Travel Puzzle.",
      },
      {
        id: "datos",
        tags: "privacidad privacy arco datos data",
        q: "¿Qué hacen con mis datos?",
        a: "Los usamos para gestionar tu reserva y atenderte. Para ejercer tus derechos ARCO escribe a info@travelpuzzle.com.mx.",
        link: { href: LEGAL_PATHS.privacy, label: "Ver aviso de privacidad" },
      },
    ],
  },
];

const EN: FaqTopic[] = [
  {
    id: "reservar",
    title: "Booking",
    items: [
      {
        id: "como-reservar",
        tags: "reserva reservacion booking",
        q: "How do I book a tour?",
        a: "On the tour page choose the date, time and number of people, and fill in your details. Your confirmation arrives by email with a link to view, change or cancel your booking. If you prefer, Mila, our AI assistant, can help you on WhatsApp.",
      },
      {
        id: "gratis",
        tags: "free propina tip",
        q: "How does a free tour work?",
        a: "Booking costs nothing. At the end, you give the guide what you think is fair for the experience; it's voluntary and goes directly to the guide, in cash. As a reference: in Europe €10 to €15 per person (€20+ if it was exceptional); in the US and Canada $10 to $20 USD; in Latin America the equivalent of $5 to $10 USD in local currency. Bring small bills or change.",
      },
      {
        id: "pago",
        tags: "precio pago price payment",
        q: "How do I pay for paid tours?",
        a: "The price, payment method and cancellation policy are shown on each tour before you book, and they're also in your confirmation.",
      },
    ],
  },
  {
    id: "cambios",
    title: "Cancellations and changes",
    items: [
      {
        id: "cancelar",
        tags: "cancelacion cancellation reembolso refund modificar cambiar change",
        q: "Can I cancel or change my booking?",
        a: "Yes, from the link in your confirmation email. Free tours can be cancelled at no cost any time before the tour. Paid tours, unless the tour says otherwise, can be cancelled with a refund up to 24 h before the start; with less than 24 h there is no refund.",
      },
      {
        id: "no-llego",
        tags: "retraso tarde late no show cargo",
        q: "What if I'm late or don't show up?",
        a: "Be on time at the meeting point: otherwise the provider may deny access without a refund. On paid tours, not showing up may incur the charge the tour states before booking.",
      },
      {
        id: "reventa",
        tags: "revender regalar resell",
        q: "Can I resell my booking?",
        a: "No. Bookings are for your personal use and your companions; resold bookings may be cancelled.",
      },
    ],
  },
  {
    id: "dia-del-tour",
    title: "On the day",
    items: [
      {
        id: "que-llevar",
        tags: "llevar requisitos bring",
        q: "What should I bring?",
        a: "Whatever each tour asks for, such as ID, suitable clothing or a minimum age. If in doubt, ask Mila on WhatsApp.",
      },
    ],
  },
  // REQ-12394: página de ayuda del conector (/ayuda#asistentes), la piden los directorios de asistentes.
  {
    id: "asistentes",
    title: "AI assistants",
    items: [
      {
        id: "buscar-con-ia",
        tags: "claude chatgpt ia ai conector connector mcp",
        q: "Can I search for experiences from an AI assistant?",
        a: "Yes, from Claude. In the connector settings, add a custom connector with this address: https://travelpuzzle.com.mx/api/mcp. No sign-in is needed. Then ask, for example: “Search Travel Puzzle for Perito Moreno glacier excursions”, “China circuits” or “what does this tour include”. It shows the price, duration and link to each experience, where you book.",
      },
      {
        id: "datos-ia",
        tags: "claude chatgpt ia ai privacidad privacy",
        q: "What data do you receive if I use an AI assistant?",
        a: "What the assistant searches for, such as the destination or type of trip. We don't ask for your name, email or payment details there, and nothing is booked or charged. If something doesn't work, write to info@travelpuzzle.com.mx.",
      },
    ],
  },
  {
    id: "contacto",
    title: "Contact and data",
    items: [
      {
        id: "contacto",
        tags: "telefono whatsapp correo email horario phone",
        q: "How can I contact you?",
        a: "On WhatsApp or at info@travelpuzzle.com.mx, from 10:00 to 14:00 and 16:00 to 20:00. All communication about your bookings is with Travel Puzzle.",
      },
      {
        id: "datos",
        tags: "privacidad privacy arco datos data",
        q: "What do you do with my data?",
        a: "We use it to manage your booking and assist you. To exercise your ARCO rights write to info@travelpuzzle.com.mx.",
        link: { href: LEGAL_PATHS.privacy, label: "Privacy notice (Spanish)" },
      },
    ],
  },
];

/** REQ-11427 (construye REQ-10638): las mismas preguntas en pt, fr, it y de. Mismos ids, tags y enlaces que el español. */
type Traduccion = { titles: Record<string, string>; items: Record<string, { q: string; a: string }>; privacyLabel: string };

const T: Record<"pt" | "fr" | "it" | "de", Traduccion> = {
  pt: {
    titles: { reservar: "Reservar", cambios: "Cancelamentos e alterações", "dia-del-tour": "No dia do tour", contacto: "Contato e dados", asistentes: "Assistentes de IA" },
    items: {
      "como-reservar": { q: "Como reservo um tour?", a: "Na página do tour, escolha a data, o horário e o número de pessoas e preencha seus dados. A confirmação chega por e-mail com um link para consultar, alterar ou cancelar sua reserva. Se preferir, a Mila, nossa assistente com IA, ajuda você pelo WhatsApp." },
      gratis: { q: "Como funciona um free tour?", a: "Reservar não custa nada. No final, você dá ao guia o que achar justo pela experiência; é voluntário e vai diretamente para o guia, em dinheiro. Como referência: na Europa, €10 a €15 por pessoa (€20 ou mais se foi excepcional); nos Estados Unidos e no Canadá, US$10 a US$20; na América Latina, o equivalente a US$5 a US$10 em moeda local. Leve notas pequenas ou trocado." },
      pago: { q: "Como se pagam os tours pagos?", a: "O preço, a forma de pagamento e a política de cancelamento aparecem em cada tour antes de reservar e também vêm na sua confirmação." },
      cancelar: { q: "Posso cancelar ou alterar minha reserva?", a: "Sim, pelo link do seu e-mail de confirmação. Os tours gratuitos podem ser cancelados sem custo a qualquer momento antes do tour. Os tours pagos, salvo indicação diferente no tour, podem ser cancelados com reembolso até 24 h antes do início; com menos de 24 h não há reembolso." },
      "no-llego": { q: "O que acontece se eu chegar atrasado ou não comparecer?", a: "Chegue pontualmente ao ponto de encontro: caso contrário, o prestador pode negar o acesso sem reembolso. Nos tours pagos, não comparecer pode gerar a cobrança que o tour indica antes de reservar." },
      reventa: { q: "Posso revender minha reserva?", a: "Não. As reservas são para uso pessoal seu e dos seus acompanhantes; reservas revendidas podem ser canceladas." },
      "que-llevar": { q: "O que devo levar?", a: "O que cada tour indicar, como documento de identidade, roupa adequada ou idade mínima. Em caso de dúvida, pergunte à Mila pelo WhatsApp." },
      contacto: { q: "Como entro em contato com vocês?", a: "Pelo WhatsApp ou em info@travelpuzzle.com.mx, das 10:00 às 14:00 e das 16:00 às 20:00 (horário da Cidade do México). Toda a comunicação sobre suas reservas é com a Travel Puzzle." },
      "buscar-con-ia": { q: "Posso buscar experiências em um assistente de IA?", a: "Sim, no Claude. Nas configurações de conectores, adicione um conector personalizado com este endereço: https://travelpuzzle.com.mx/api/mcp. Não é preciso fazer login. Depois pergunte, por exemplo: “Busque na Travel Puzzle excursões à geleira Perito Moreno”, “circuitos pela China” ou “o que este tour inclui”. Ele mostra preço, duração e o link de cada experiência, onde você reserva." },
      "datos-ia": { q: "Que dados vocês recebem se eu usar um assistente de IA?", a: "O que o assistente busca, como o destino ou o tipo de viagem. Por essa via não pedimos nome, e-mail nem dados de pagamento, e nada é reservado nem cobrado. Se algo não funcionar, escreva para info@travelpuzzle.com.mx." },
      datos: { q: "O que vocês fazem com meus dados?", a: "Usamos seus dados para gerenciar sua reserva e atender você. Para exercer seus direitos ARCO, escreva para info@travelpuzzle.com.mx." },
    },
    privacyLabel: "Ver aviso de privacidade",
  },
  fr: {
    titles: { reservar: "Réserver", cambios: "Annulations et modifications", "dia-del-tour": "Le jour du tour", contacto: "Contact et données", asistentes: "Assistants IA" },
    items: {
      "como-reservar": { q: "Comment réserver un tour ?", a: "Sur la page du tour, choisissez la date, l'horaire et le nombre de personnes, puis renseignez vos coordonnées. La confirmation arrive par e-mail avec un lien pour consulter, modifier ou annuler votre réservation. Si vous préférez, Mila, notre assistante IA, vous aide sur WhatsApp." },
      gratis: { q: "Comment fonctionne un free tour ?", a: "Réserver ne coûte rien. À la fin, vous donnez au guide ce qui vous semble juste pour l'expérience ; c'est volontaire et remis directement au guide, en espèces. À titre indicatif : en Europe, 10 à 15 € par personne (20 € ou plus si c'était exceptionnel) ; aux États-Unis et au Canada, 10 à 20 USD ; en Amérique latine, l'équivalent de 5 à 10 USD en monnaie locale. Prévoyez des petites coupures ou de la monnaie." },
      pago: { q: "Comment payer les tours payants ?", a: "Le prix, le mode de paiement et la politique d'annulation sont indiqués sur chaque tour avant la réservation et figurent aussi dans votre confirmation." },
      cancelar: { q: "Puis-je annuler ou modifier ma réservation ?", a: "Oui, depuis le lien de votre e-mail de confirmation. Les tours gratuits s'annulent sans frais à tout moment avant le tour. Les tours payants, sauf indication contraire du tour, s'annulent avec remboursement jusqu'à 24 h avant le début ; à moins de 24 h, il n'y a pas de remboursement." },
      "no-llego": { q: "Que se passe-t-il si j'arrive en retard ou si je ne me présente pas ?", a: "Soyez ponctuel au point de rendez-vous : sinon, le prestataire peut vous refuser l'accès sans remboursement. Pour les tours payants, ne pas vous présenter peut entraîner les frais que le tour indique avant la réservation." },
      reventa: { q: "Puis-je revendre ma réservation ?", a: "Non. Les réservations sont destinées à votre usage personnel et à celui de vos accompagnants ; les réservations revendues peuvent être annulées." },
      "que-llevar": { q: "Que dois-je apporter ?", a: "Ce que chaque tour indique, comme une pièce d'identité, une tenue adaptée ou un âge minimum. En cas de doute, demandez à Mila sur WhatsApp." },
      contacto: { q: "Comment vous contacter ?", a: "Sur WhatsApp ou à info@travelpuzzle.com.mx, de 10 h à 14 h et de 16 h à 20 h (heure de Mexico). Toute la communication concernant vos réservations se fait avec Travel Puzzle." },
      "buscar-con-ia": { q: "Puis-je chercher des expériences depuis un assistant IA ?", a: "Oui, depuis Claude. Dans les réglages des connecteurs, ajoutez un connecteur personnalisé avec cette adresse : https://travelpuzzle.com.mx/api/mcp. Aucune connexion n'est demandée. Posez ensuite votre question, par exemple : « Cherche sur Travel Puzzle des excursions au glacier Perito Moreno », « circuits en Chine » ou « que comprend ce tour ». Il affiche le prix, la durée et le lien de chaque expérience, où vous réservez." },
      "datos-ia": { q: "Quelles données recevez-vous si j'utilise un assistant IA ?", a: "Ce que l'assistant recherche, comme la destination ou le type de voyage. Par ce canal, nous ne demandons ni nom, ni e-mail, ni données de paiement, et rien n'est réservé ni débité. Si quelque chose ne fonctionne pas, écrivez à info@travelpuzzle.com.mx." },
      datos: { q: "Que faites-vous de mes données ?", a: "Nous les utilisons pour gérer votre réservation et vous assister. Pour exercer vos droits ARCO, écrivez à info@travelpuzzle.com.mx." },
    },
    privacyLabel: "Voir l'avis de confidentialité",
  },
  it: {
    titles: { reservar: "Prenotare", cambios: "Cancellazioni e modifiche", "dia-del-tour": "Il giorno del tour", contacto: "Contatti e dati", asistentes: "Assistenti IA" },
    items: {
      "como-reservar": { q: "Come prenoto un tour?", a: "Nella pagina del tour scegli la data, l'orario e il numero di persone e inserisci i tuoi dati. La conferma arriva via e-mail con un link per consultare, modificare o cancellare la prenotazione. Se preferisci, Mila, la nostra assistente con IA, ti aiuta su WhatsApp." },
      gratis: { q: "Come funziona un free tour?", a: "Prenotare non costa nulla. Alla fine dai alla guida quello che ritieni giusto per l'esperienza; è volontario e va direttamente alla guida, in contanti. Come riferimento: in Europa da 10 a 15 € a persona (20 € o più se è stato eccezionale); negli Stati Uniti e in Canada da 10 a 20 USD; in America Latina l'equivalente di 5-10 USD in valuta locale. Porta banconote di piccolo taglio o monete." },
      pago: { q: "Come si pagano i tour a pagamento?", a: "Il prezzo, il metodo di pagamento e la politica di cancellazione sono indicati in ogni tour prima della prenotazione e si trovano anche nella tua conferma." },
      cancelar: { q: "Posso cancellare o modificare la prenotazione?", a: "Sì, dal link nell'e-mail di conferma. I tour gratuiti si cancellano senza costi in qualsiasi momento prima del tour. I tour a pagamento, salvo diversa indicazione del tour, si cancellano con rimborso fino a 24 ore prima dell'inizio; con meno di 24 ore non è previsto alcun rimborso." },
      "no-llego": { q: "Cosa succede se arrivo in ritardo o non mi presento?", a: "Presentati puntuale al punto d'incontro: altrimenti il fornitore può negarti l'accesso senza rimborso. Nei tour a pagamento, la mancata presentazione può comportare l'addebito che il tour indica prima della prenotazione." },
      reventa: { q: "Posso rivendere la mia prenotazione?", a: "No. Le prenotazioni sono per uso personale tuo e dei tuoi accompagnatori; le prenotazioni rivendute possono essere cancellate." },
      "que-llevar": { q: "Cosa devo portare?", a: "Quello che indica ogni tour, come un documento d'identità, un abbigliamento adeguato o un'età minima. In caso di dubbi, chiedi a Mila su WhatsApp." },
      contacto: { q: "Come posso contattarvi?", a: "Su WhatsApp o all'indirizzo info@travelpuzzle.com.mx, dalle 10:00 alle 14:00 e dalle 16:00 alle 20:00 (ora di Città del Messico). Tutta la comunicazione sulle tue prenotazioni avviene con Travel Puzzle." },
      "buscar-con-ia": { q: "Posso cercare esperienze da un assistente IA?", a: "Sì, da Claude. Nelle impostazioni dei connettori aggiungi un connettore personalizzato con questo indirizzo: https://travelpuzzle.com.mx/api/mcp. Non serve accedere. Poi chiedi, per esempio: «Cerca su Travel Puzzle escursioni al ghiacciaio Perito Moreno», «circuiti in Cina» o «cosa include questo tour». Mostra prezzo, durata e il link di ogni esperienza, dove prenoti." },
      "datos-ia": { q: "Quali dati ricevete se uso un assistente IA?", a: "Quello che l'assistente cerca, come la destinazione o il tipo di viaggio. Per questa via non chiediamo nome, e-mail né dati di pagamento, e non si prenota né si addebita nulla. Se qualcosa non funziona, scrivi a info@travelpuzzle.com.mx." },
      datos: { q: "Cosa fate con i miei dati?", a: "Li usiamo per gestire la tua prenotazione e assisterti. Per esercitare i tuoi diritti ARCO scrivi a info@travelpuzzle.com.mx." },
    },
    privacyLabel: "Leggi l'informativa sulla privacy",
  },
  de: {
    titles: { reservar: "Buchen", cambios: "Stornierungen und Änderungen", "dia-del-tour": "Am Tag der Tour", contacto: "Kontakt und Daten", asistentes: "KI-Assistenten" },
    items: {
      "como-reservar": { q: "Wie buche ich eine Tour?", a: "Wählen Sie auf der Seite der Tour Datum, Uhrzeit und Personenzahl und geben Sie Ihre Daten ein. Die Bestätigung kommt per E-Mail mit einem Link, über den Sie Ihre Buchung ansehen, ändern oder stornieren können. Wenn Sie möchten, hilft Ihnen Mila, unsere KI-Assistentin, über WhatsApp." },
      gratis: { q: "Wie funktioniert ein Free tour?", a: "Die Buchung kostet nichts. Am Ende geben Sie dem Guide, was Ihnen für das Erlebnis angemessen erscheint; das ist freiwillig und geht direkt an den Guide, in bar. Als Richtwert: in Europa 10 bis 15 € pro Person (20 € oder mehr, wenn es außergewöhnlich war); in den USA und Kanada 10 bis 20 USD; in Lateinamerika umgerechnet 5 bis 10 USD in Landeswährung. Nehmen Sie kleine Scheine oder Kleingeld mit." },
      pago: { q: "Wie bezahle ich kostenpflichtige Touren?", a: "Preis, Zahlungsart und Stornobedingungen stehen vor der Buchung bei jeder Tour und auch in Ihrer Bestätigung." },
      cancelar: { q: "Kann ich meine Buchung stornieren oder ändern?", a: "Ja, über den Link in Ihrer Bestätigungs-E-Mail. Kostenlose Touren können jederzeit vor der Tour kostenfrei storniert werden. Kostenpflichtige Touren können, sofern bei der Tour nichts anderes angegeben ist, bis 24 Stunden vor Beginn mit Erstattung storniert werden; bei weniger als 24 Stunden gibt es keine Erstattung." },
      "no-llego": { q: "Was passiert, wenn ich zu spät komme oder nicht erscheine?", a: "Seien Sie pünktlich am Treffpunkt: Andernfalls kann der Anbieter Ihnen den Zutritt ohne Erstattung verweigern. Bei kostenpflichtigen Touren kann ein Nichterscheinen die Gebühr auslösen, die die Tour vor der Buchung angibt." },
      reventa: { q: "Kann ich meine Buchung weiterverkaufen?", a: "Nein. Buchungen sind für Ihren persönlichen Gebrauch und den Ihrer Begleitpersonen bestimmt; weiterverkaufte Buchungen können storniert werden." },
      "que-llevar": { q: "Was muss ich mitbringen?", a: "Was die jeweilige Tour angibt, zum Beispiel einen Ausweis, passende Kleidung oder ein Mindestalter. Fragen Sie im Zweifel Mila über WhatsApp." },
      contacto: { q: "Wie erreiche ich Sie?", a: "Über WhatsApp oder unter info@travelpuzzle.com.mx, von 10:00 bis 14:00 und von 16:00 bis 20:00 Uhr (Ortszeit Mexiko-Stadt). Die gesamte Kommunikation zu Ihren Buchungen läuft über Travel Puzzle." },
      "buscar-con-ia": { q: "Kann ich Erlebnisse über einen KI-Assistenten suchen?", a: "Ja, über Claude. Fügen Sie in den Connector-Einstellungen einen eigenen Connector mit dieser Adresse hinzu: https://travelpuzzle.com.mx/api/mcp. Eine Anmeldung ist nicht nötig. Fragen Sie dann zum Beispiel: „Suche bei Travel Puzzle Ausflüge zum Perito-Moreno-Gletscher“, „Rundreisen durch China“ oder „Was ist in dieser Tour enthalten?“. Sie sehen Preis, Dauer und den Link zu jedem Erlebnis, wo Sie buchen." },
      "datos-ia": { q: "Welche Daten erhalten Sie, wenn ich einen KI-Assistenten nutze?", a: "Das, wonach der Assistent sucht, etwa Reiseziel oder Reiseart. Auf diesem Weg fragen wir weder nach Name noch E-Mail noch Zahlungsdaten, und es wird nichts gebucht oder abgebucht. Wenn etwas nicht funktioniert, schreiben Sie an info@travelpuzzle.com.mx." },
      datos: { q: "Was machen Sie mit meinen Daten?", a: "Wir verwenden sie, um Ihre Buchung zu verwalten und Sie zu betreuen. Um Ihre ARCO-Rechte auszuüben, schreiben Sie an info@travelpuzzle.com.mx." },
    },
    privacyLabel: "Datenschutzhinweis ansehen",
  },
};

/** Arma un idioma a partir del español: misma estructura, ids, tags y enlaces; solo cambian textos. */
// REQ-11427
function traducirTemas(t: Traduccion): FaqTopic[] {
  return ES.map((topic) => ({
    ...topic,
    title: t.titles[topic.id] ?? topic.title,
    items: topic.items.map((i) => ({ ...i, ...(t.items[i.id] ?? {}), ...(i.link ? { link: { ...i.link, label: t.privacyLabel } } : {}) })),
  }));
}
const POR_IDIOMA: Record<string, FaqTopic[]> = { es: ES, en: EN, pt: traducirTemas(T.pt), fr: traducirTemas(T.fr), it: traducirTemas(T.it), de: traducirTemas(T.de) };

/** REQ-11427: idiomas con preguntas propias (los demás, en inglés). */
export const FAQ_IDIOMAS = ["es", "en", "pt", "fr", "it", "de"] as const;
/** Ids del español sin traducción en un idioma (para la prueba). */
// REQ-11427
export function faltantes(lang: "pt" | "fr" | "it" | "de"): string[] {
  const t = T[lang];
  return [...ES.filter((x) => !t.titles[x.id]).map((x) => `tema:${x.id}`), ...ES.flatMap((x) => x.items).filter((i) => !t.items[i.id]).map((i) => i.id)];
}

// REQ-11427
export function faqTopics(lang: string): FaqTopic[] {
  return POR_IDIOMA[lang] ?? EN;
}

/** Minúsculas y sin acentos, para buscar como escribe la gente. */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Filtra por pregunta y respuesta; una búsqueda vacía regresa todo. */
export function searchFaq(items: FaqItem[], query: string): FaqItem[] {
  const q = normalize(query);
  if (!q) return items;
  return items.filter((i) => normalize(`${i.q} ${i.a} ${i.tags ?? ""}`).includes(q));
}

export interface HelpCopy {
  eyebrow: string;
  title: string;
  sub: string;
  search: string;
  empty: string;
  stillTitle: string;
  stillSub: string;
  stillCta: string;
  waText: string;
  footerLink: string;
}

const COPY_ES: HelpCopy = {
  eyebrow: "TRAVEL PUZZLE · AYUDA",
  title: "Centro de ayuda",
  sub: "Respuestas rápidas sobre reservas, cancelaciones y el día de tu tour.",
  search: "Buscar en la ayuda",
  empty: "No encontramos esa pregunta. Escríbenos y te ayudamos.",
  stillTitle: "¿No encontraste tu respuesta?",
  stillSub: "Mila, nuestra asistente con IA, te contesta por WhatsApp.",
  stillCta: "Escribir a Mila",
  waText: "Hola Travel Puzzle, tengo una duda: ",
  footerLink: "Centro de ayuda",
};

const COPY_EN: HelpCopy = {
  eyebrow: "TRAVEL PUZZLE · HELP",
  title: "Help center",
  sub: "Quick answers about bookings, cancellations and the day of your tour.",
  search: "Search help",
  empty: "We couldn't find that question. Message us and we'll help.",
  stillTitle: "Didn't find your answer?",
  stillSub: "Mila, our AI assistant, will answer you on WhatsApp.",
  stillCta: "Message Mila",
  waText: "Hi Travel Puzzle, I have a question: ",
  footerLink: "Help center",
};

// REQ-11427: el centro de ayuda en pt, fr, it y de.
const COPY_OTROS: Record<"pt" | "fr" | "it" | "de", HelpCopy> = {
  pt: { eyebrow: "TRAVEL PUZZLE · AJUDA", title: "Central de ajuda", sub: "Respostas rápidas sobre reservas, cancelamentos e o dia do seu tour.", search: "Buscar na ajuda", empty: "Não encontramos essa pergunta. Escreva para nós e ajudamos você.", stillTitle: "Não encontrou sua resposta?", stillSub: "A Mila, nossa assistente com IA, responde pelo WhatsApp.", stillCta: "Escrever para a Mila", waText: "Olá, Travel Puzzle, tenho uma dúvida: ", footerLink: "Central de ajuda" },
  fr: { eyebrow: "TRAVEL PUZZLE · AIDE", title: "Centre d'aide", sub: "Des réponses rapides sur les réservations, les annulations et le jour de votre tour.", search: "Rechercher dans l'aide", empty: "Nous n'avons pas trouvé cette question. Écrivez-nous et nous vous aiderons.", stillTitle: "Vous n'avez pas trouvé votre réponse ?", stillSub: "Mila, notre assistante IA, vous répond sur WhatsApp.", stillCta: "Écrire à Mila", waText: "Bonjour Travel Puzzle, j'ai une question : ", footerLink: "Centre d'aide" },
  it: { eyebrow: "TRAVEL PUZZLE · AIUTO", title: "Centro assistenza", sub: "Risposte rapide su prenotazioni, cancellazioni e il giorno del tuo tour.", search: "Cerca nell'assistenza", empty: "Non abbiamo trovato questa domanda. Scrivici e ti aiutiamo.", stillTitle: "Non hai trovato la risposta?", stillSub: "Mila, la nostra assistente con IA, ti risponde su WhatsApp.", stillCta: "Scrivi a Mila", waText: "Ciao Travel Puzzle, ho una domanda: ", footerLink: "Centro assistenza" },
  de: { eyebrow: "TRAVEL PUZZLE · HILFE", title: "Hilfe-Center", sub: "Schnelle Antworten zu Buchungen, Stornierungen und dem Tag Ihrer Tour.", search: "Hilfe durchsuchen", empty: "Diese Frage haben wir nicht gefunden. Schreiben Sie uns, wir helfen Ihnen.", stillTitle: "Keine Antwort gefunden?", stillSub: "Mila, unsere KI-Assistentin, antwortet Ihnen über WhatsApp.", stillCta: "Mila schreiben", waText: "Hallo Travel Puzzle, ich habe eine Frage: ", footerLink: "Hilfe-Center" },
};

// REQ-11427
export function helpCopy(lang: string): HelpCopy {
  if (lang === "es") return COPY_ES;
  return COPY_OTROS[lang as keyof typeof COPY_OTROS] ?? COPY_EN;
}

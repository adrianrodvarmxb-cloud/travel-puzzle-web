/**
 * REQ-250: copy de /asesores, «Habla con un asesor de viaje» (es/en). Puro.
 * El encargo lo llamó «Habla con nuestros viajeros expertos»; el PO pidió no prometer expertos que no existan:
 * aquí son asesores de viaje de Travel Puzzle, y solo se dice lo que hacen hoy (proponer tours y horarios por WhatsApp,
 * de 10:00 a 14:00 y de 16:00 a 20:00). El bloque de personas queda en borrador hasta tener nombres, fotos y permisos.
 */
import { textsOf } from "@/site/lib/vocab";

export interface AdvisorBlock { id: string; status: "aprobado" | "pendiente"; title: string; items: { title: string; text: string }[] }

export interface AdvisorCopy {
  eyebrow: string;
  h1: string;
  lead: string;
  breadcrumbHome: string;
  meta: { title: string; description: string };
  wa: { title: string; text: string; cta: string; prefill: string; hours: string };
  blocks: AdvisorBlock[];
  form: {
    title: string; text: string; name: string; email: string; phone: string; destination: string; destinationHint: string;
    when: string; whenHint: string; message: string; consentA: string; consentLink: string; send: string; sending: string;
    sent: string; sentText: string; errorGeneric: string; errorUnavailable: string; fallback: string;
  };
}

const ES: AdvisorCopy = {
  eyebrow: "Asesoría personalizada",
  h1: "Habla con un asesor de viaje",
  lead: "Cuéntanos a dónde vas y cuántos días tienes. Un asesor de Travel Puzzle te propone tours y horarios a tu medida.",
  breadcrumbHome: "Inicio",
  meta: {
    title: "Habla con un asesor de viaje",
    description: "Escríbele a un asesor de viaje de Travel Puzzle por WhatsApp o déjanos tus datos: te propone tours y horarios para tu viaje.",
  },
  wa: {
    title: "Escríbele por WhatsApp",
    text: "Es la forma más rápida de hablar con un asesor.",
    cta: "Hablar con un asesor",
    prefill: "Hola Travel Puzzle, quiero hablar con un asesor de viaje. Voy a: ",
    hours: "De 10:00 a 14:00 y de 16:00 a 20:00 horas.",
  },
  blocks: [
    {
      id: "como-funciona", status: "aprobado", title: "Cómo funciona",
      items: [
        { title: "Nos cuentas tu viaje", text: "Destino, fechas y cuántas personas van. Por WhatsApp o con el formulario." },
        { title: "Te proponemos tours y horarios", text: "El asesor te sugiere tours para los días que tienes, con su precio y sus condiciones." },
        { title: "Tú decides", text: "Reservas lo que te guste. Los tours los operan guías y agencias de cada ciudad." },
      ],
    },
    {
      id: "equipo", status: "pendiente", title: "Quiénes te atienden",
      items: [{ title: "[PO: nombre del asesor]", text: "[PO: destinos que conoce, foto y permiso escrito para publicarlo]" }],
    },
  ],
  form: {
    title: "O déjanos tus datos",
    text: "Un asesor te escribe al correo (o al WhatsApp, si nos lo das).",
    name: "Nombre",
    email: "Correo",
    phone: "WhatsApp (opcional)",
    destination: "¿A dónde quieres ir?",
    destinationHint: "Ciudad o país",
    when: "¿Cuándo? (opcional)",
    whenHint: "Por ejemplo: marzo, 8 días",
    message: "Algo más (opcional)",
    consentA: "Leí y acepto el",
    consentLink: "Aviso de privacidad",
    send: "Enviar",
    sending: "Enviando…",
    sent: "Recibimos tus datos.",
    sentText: "Un asesor de Travel Puzzle te escribe de 10:00 a 14:00 y de 16:00 a 20:00 horas.",
    errorGeneric: "No se pudo enviar. Revisa los datos o escríbenos por WhatsApp.",
    errorUnavailable: "El formulario no está disponible ahora. Escríbenos por WhatsApp.",
    fallback: "Escríbenos por WhatsApp",
  },
};

const EN: AdvisorCopy = {
  ...ES,
  eyebrow: "Personal advice",
  h1: "Talk to a travel advisor",
  lead: "Tell us where you're going and for how many days. A Travel Puzzle advisor will propose tours and times tailored to you.",
  breadcrumbHome: "Home",
  wa: {
    title: "Message us on WhatsApp",
    text: "The fastest way to talk to an advisor.",
    cta: "Talk to an advisor",
    prefill: "Hi Travel Puzzle, I'd like to talk to a travel advisor. I'm going to: ",
    hours: "From 10:00 to 14:00 and 16:00 to 20:00.",
  },
  blocks: [
    {
      id: "como-funciona", status: "aprobado", title: "How it works",
      items: [
        { title: "Tell us about your trip", text: "Destination, dates and how many people. On WhatsApp or with the form." },
        { title: "We suggest tours and times", text: "The advisor suggests tours for the days you have, with their price and conditions." },
        { title: "You decide", text: "Book what you like. Tours are run by guides and agencies in each city." },
      ],
    },
    { id: "equipo", status: "pendiente", title: "Who helps you", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: {
    ...ES.form,
    title: "Or leave us your details",
    text: "An advisor will write to your email (or WhatsApp, if you give it to us).",
    name: "Name",
    email: "Email",
    phone: "WhatsApp (optional)",
    destination: "Where do you want to go?",
    destinationHint: "City or country",
    when: "When? (optional)",
    whenHint: "For example: March, 8 days",
    message: "Anything else (optional)",
    consentA: "I have read and accept the",
    consentLink: "Privacy notice",
    send: "Send",
    sending: "Sending…",
    sent: "We got your details.",
    sentText: "A Travel Puzzle advisor will write to you from 10:00 to 14:00 and 16:00 to 20:00.", // REQ-3382 (horario de REQ-1248)
    errorGeneric: "It couldn't be sent. Check your details or message us on WhatsApp.",
    errorUnavailable: "The form isn't available right now. Message us on WhatsApp.",
    fallback: "Message us on WhatsApp",
  },
};

const PT: AdvisorCopy = {
  ...EN,
  eyebrow: "Atendimento personalizado", h1: "Fale com um consultor de viagem", lead: "Conte para onde vai e quantos dias tem. Um consultor da Travel Puzzle propõe passeios e horários sob medida.", breadcrumbHome: "Início",
  wa: { title: "Escreva pelo WhatsApp", text: "É a forma mais rápida de falar com um consultor.", cta: "Falar com um consultor", prefill: "Olá Travel Puzzle, quero falar com um consultor de viagem. Vou para: ", hours: "Das 10:00 às 14:00 e das 16:00 às 20:00." },
  blocks: [
    { id: "como-funciona", status: "aprobado", title: "Como funciona", items: [{ title: "Você conta a viagem", text: "Destino, datas e quantas pessoas vão. Pelo WhatsApp ou pelo formulário." }, { title: "Propomos passeios e horários", text: "O consultor sugere passeios para os seus dias, com preço e condições." }, { title: "Você decide", text: "Reserve o que gostar. Os passeios são operados por guias e agências de cada cidade." }] },
    { id: "equipo", status: "pendiente", title: "Quem atende", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: { title: "Ou deixe seus dados", text: "Um consultor escreve para seu e-mail (ou WhatsApp, se informar).", name: "Nome", email: "E-mail", phone: "WhatsApp (opcional)", destination: "Para onde quer ir?", destinationHint: "Cidade ou país", when: "Quando? (opcional)", whenHint: "Por exemplo: março, 8 dias", message: "Algo mais (opcional)", consentA: "Li e aceito o", consentLink: "Aviso de privacidade", send: "Enviar", sending: "Enviando…", sent: "Recebemos seus dados.", sentText: "Um consultor da Travel Puzzle escreve das 10:00 às 14:00 e das 16:00 às 20:00.", errorGeneric: "Não foi possível enviar. Revise os dados ou escreva pelo WhatsApp.", errorUnavailable: "O formulário não está disponível agora. Escreva pelo WhatsApp.", fallback: "Escreva pelo WhatsApp" },
};

const FR: AdvisorCopy = {
  ...EN,
  eyebrow: "Conseil personnalisé", h1: "Parlez à un conseiller voyage", lead: "Dites-nous où vous allez et pour combien de jours. Un conseiller Travel Puzzle vous propose des visites et des horaires sur mesure.", breadcrumbHome: "Accueil",
  wa: { title: "Écrivez-nous sur WhatsApp", text: "Le moyen le plus rapide de parler à un conseiller.", cta: "Parler à un conseiller", prefill: "Bonjour Travel Puzzle, je souhaite parler à un conseiller voyage. Je vais à : ", hours: "De 10 h à 14 h et de 16 h à 20 h." },
  blocks: [
    { id: "como-funciona", status: "aprobado", title: "Comment ça marche", items: [{ title: "Racontez-nous votre voyage", text: "Destination, dates et nombre de personnes. Sur WhatsApp ou via le formulaire." }, { title: "Nous proposons visites et horaires", text: "Le conseiller suggère des visites pour vos jours, avec leur prix et leurs conditions." }, { title: "Vous décidez", text: "Réservez ce qui vous plaît. Les visites sont assurées par des guides et des agences de chaque ville." }] },
    { id: "equipo", status: "pendiente", title: "Qui vous répond", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: { title: "Ou laissez-nous vos coordonnées", text: "Un conseiller vous écrit par e-mail (ou WhatsApp, si vous l’indiquez).", name: "Nom", email: "E-mail", phone: "WhatsApp (facultatif)", destination: "Où voulez-vous aller ?", destinationHint: "Ville ou pays", when: "Quand ? (facultatif)", whenHint: "Par exemple : mars, 8 jours", message: "Autre chose (facultatif)", consentA: "J’ai lu et j’accepte l’", consentLink: "Avis de confidentialité", send: "Envoyer", sending: "Envoi…", sent: "Nous avons reçu vos coordonnées.", sentText: "Un conseiller Travel Puzzle vous écrit de 10 h à 14 h et de 16 h à 20 h.", errorGeneric: "Envoi impossible. Vérifiez les données ou écrivez-nous sur WhatsApp.", errorUnavailable: "Le formulaire est indisponible pour le moment. Écrivez-nous sur WhatsApp.", fallback: "Écrivez-nous sur WhatsApp" },
};

const DE: AdvisorCopy = {
  ...EN,
  eyebrow: "Persönliche Beratung", h1: "Sprich mit einer Reiseberatung", lead: "Sag uns, wohin du reist und wie viele Tage du hast. Die Beratung von Travel Puzzle schlägt dir passende Touren und Uhrzeiten vor.", breadcrumbHome: "Startseite",
  wa: { title: "Schreib uns auf WhatsApp", text: "Der schnellste Weg zur Beratung.", cta: "Mit der Beratung sprechen", prefill: "Hallo Travel Puzzle, ich möchte mit einer Reiseberatung sprechen. Ich reise nach: ", hours: "Von 10:00 bis 14:00 und von 16:00 bis 20:00 Uhr." },
  blocks: [
    { id: "como-funciona", status: "aprobado", title: "So funktioniert es", items: [{ title: "Du erzählst von deiner Reise", text: "Ziel, Daten und Personenzahl. Auf WhatsApp oder über das Formular." }, { title: "Wir schlagen Touren und Zeiten vor", text: "Die Beratung schlägt Touren für deine Tage vor, mit Preis und Bedingungen." }, { title: "Du entscheidest", text: "Buche, was dir gefällt. Die Touren führen Guides und Agenturen vor Ort durch." }] },
    { id: "equipo", status: "pendiente", title: "Wer dich berät", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: { title: "Oder hinterlasse deine Daten", text: "Die Beratung schreibt dir per E-Mail (oder WhatsApp, wenn du es angibst).", name: "Name", email: "E-Mail", phone: "WhatsApp (optional)", destination: "Wohin möchtest du reisen?", destinationHint: "Stadt oder Land", when: "Wann? (optional)", whenHint: "Zum Beispiel: März, 8 Tage", message: "Sonst noch etwas (optional)", consentA: "Ich habe gelesen und akzeptiere den", consentLink: "Datenschutzhinweis", send: "Senden", sending: "Wird gesendet…", sent: "Wir haben deine Daten erhalten.", sentText: "Die Beratung von Travel Puzzle schreibt dir von 10:00 bis 14:00 und von 16:00 bis 20:00 Uhr.", errorGeneric: "Senden nicht möglich. Prüfe die Angaben oder schreib uns auf WhatsApp.", errorUnavailable: "Das Formular ist gerade nicht verfügbar. Schreib uns auf WhatsApp.", fallback: "Schreib uns auf WhatsApp" },
};

const IT: AdvisorCopy = {
  ...EN,
  eyebrow: "Consulenza personalizzata", h1: "Parla con un consulente di viaggio", lead: "Dicci dove vai e quanti giorni hai. Un consulente Travel Puzzle ti propone tour e orari su misura.", breadcrumbHome: "Home",
  wa: { title: "Scrivici su WhatsApp", text: "È il modo più rapido per parlare con un consulente.", cta: "Parla con un consulente", prefill: "Ciao Travel Puzzle, vorrei parlare con un consulente di viaggio. Vado a: ", hours: "Dalle 10:00 alle 14:00 e dalle 16:00 alle 20:00." },
  blocks: [
    { id: "como-funciona", status: "aprobado", title: "Come funziona", items: [{ title: "Ci racconti il viaggio", text: "Destinazione, date e numero di persone. Su WhatsApp o con il modulo." }, { title: "Ti proponiamo tour e orari", text: "Il consulente suggerisce tour per i tuoi giorni, con prezzo e condizioni." }, { title: "Decidi tu", text: "Prenoti ciò che ti piace. I tour sono gestiti da guide e agenzie di ogni città." }] },
    { id: "equipo", status: "pendiente", title: "Chi ti segue", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: { title: "Oppure lasciaci i tuoi dati", text: "Un consulente ti scrive via e-mail (o su WhatsApp, se ce lo lasci).", name: "Nome", email: "E-mail", phone: "WhatsApp (facoltativo)", destination: "Dove vuoi andare?", destinationHint: "Città o paese", when: "Quando? (facoltativo)", whenHint: "Per esempio: marzo, 8 giorni", message: "Altro (facoltativo)", consentA: "Ho letto e accetto l’", consentLink: "Informativa sulla privacy", send: "Invia", sending: "Invio…", sent: "Abbiamo ricevuto i tuoi dati.", sentText: "Un consulente Travel Puzzle ti scrive dalle 10:00 alle 14:00 e dalle 16:00 alle 20:00.", errorGeneric: "Invio non riuscito. Controlla i dati o scrivici su WhatsApp.", errorUnavailable: "Il modulo non è disponibile ora. Scrivici su WhatsApp.", fallback: "Scrivici su WhatsApp" },
};

export function advisorCopy(lang: string): AdvisorCopy {
  return ({ es: ES, pt: PT, fr: FR, de: DE, it: IT } as Record<string, AdvisorCopy>)[lang] ?? EN; // REQ-11931
}

// REQ-250: solo bloques aprobados y sin huecos [PO: …].
export function visibleAdvisorBlocks(c: AdvisorCopy): AdvisorBlock[] {
  return c.blocks.filter((b) => b.status === "aprobado" && !textsOf(b).some((t) => t.includes("[PO:")));
}

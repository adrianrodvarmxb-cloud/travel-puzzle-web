/**
 * REQ-250: copy de /asesores, «Habla con Mila» (es/en). Puro. REQ-11873: antes «Habla con un asesor de viaje».
 * El encargo lo llamó «Habla con nuestros viajeros expertos»; el PO pidió no prometer expertos que no existan:
 * aquí atiende Mila, y solo se dice lo que hace hoy (proponer tours y horarios por WhatsApp; el equipo la respalda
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
  eyebrow: "Asistente con IA",
  h1: "Habla con Mila",
  lead: "Cuéntanos a dónde vas y cuántos días tienes. Mila, nuestra asistente de viaje con inteligencia artificial, te propone tours y horarios a tu medida.",
  breadcrumbHome: "Inicio",
  meta: {
    title: "Habla con Mila, asistente de viaje con IA",
    description: "Escríbele a Mila, la asistente con IA de Travel Puzzle, por WhatsApp o déjanos tus datos: te propone tours y horarios para tu viaje.",
  },
  wa: {
    title: "Escríbele por WhatsApp",
    text: "Es la forma más rápida: Mila te contesta a cualquier hora.",
    cta: "Escribir a Mila",
    prefill: "Hola Mila, quiero ayuda para armar mi viaje.",
    hours: "Nuestro equipo la respalda de 10:00 a 14:00 y de 16:00 a 20:00 horas.",
  },
  blocks: [
    {
      id: "como-funciona", status: "aprobado", title: "Cómo funciona",
      items: [
        { title: "Nos cuentas tu viaje", text: "Destino, fechas y cuántas personas van. Por WhatsApp o con el formulario." },
        { title: "Te proponemos tours y horarios", text: "Mila te sugiere tours para los días que tienes, con su precio y sus condiciones." },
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
    text: "Te escribimos al correo (o al WhatsApp, si nos lo das).",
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
    sentText: "Mila te lo confirma por correo. Si quieres una respuesta más rápida, escríbele por WhatsApp.",
    errorGeneric: "No se pudo enviar. Revisa los datos o escríbenos por WhatsApp.",
    errorUnavailable: "El formulario no está disponible ahora. Escríbenos por WhatsApp.",
    fallback: "Escríbenos por WhatsApp",
  },
};

const EN: AdvisorCopy = {
  ...ES,
  eyebrow: "AI assistant",
  h1: "Talk to Mila",
  lead: "Tell us where you're going and for how many days. Mila, our AI travel assistant, suggests tours and times tailored to you.",
  breadcrumbHome: "Home",
  wa: {
    title: "Message us on WhatsApp",
    text: "The fastest way: Mila replies at any time.",
    cta: "Message Mila",
    prefill: "Hi Mila, I'd like help planning my trip.",
    hours: "Our team backs her up from 10:00 to 14:00 and 16:00 to 20:00.",
  },
  blocks: [
    {
      id: "como-funciona", status: "aprobado", title: "How it works",
      items: [
        { title: "Tell us about your trip", text: "Destination, dates and how many people. On WhatsApp or with the form." },
        { title: "We suggest tours and times", text: "Mila suggests tours for the days you have, with their price and conditions." },
        { title: "You decide", text: "Book what you like. Tours are run by guides and agencies in each city." },
      ],
    },
    { id: "equipo", status: "pendiente", title: "Who helps you", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: {
    ...ES.form,
    title: "Or leave us your details",
    text: "We will write to your email (or WhatsApp, if you give it to us).",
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
    sentText: "Mila confirms it by email. For a faster answer, message her on WhatsApp.",
    errorGeneric: "It couldn't be sent. Check your details or message us on WhatsApp.",
    errorUnavailable: "The form isn't available right now. Message us on WhatsApp.",
    fallback: "Message us on WhatsApp",
  },
};

const PT: AdvisorCopy = {
  ...EN,
  eyebrow: "Assistente com IA", h1: "Fale com a Mila", lead: "Conte para onde vai e quantos dias tem. A Mila, nossa assistente de viagem com inteligência artificial, propõe passeios e horários sob medida.", breadcrumbHome: "Início",
  wa: { title: "Escreva pelo WhatsApp", text: "É a forma mais rápida: a Mila responde a qualquer hora.", cta: "Escrever para a Mila", prefill: "Olá Mila, quero ajuda para montar minha viagem.", hours: "Nossa equipe a apoia das 10:00 às 14:00 e das 16:00 às 20:00." },
  blocks: [
    { id: "como-funciona", status: "aprobado", title: "Como funciona", items: [{ title: "Você conta a viagem", text: "Destino, datas e quantas pessoas vão. Pelo WhatsApp ou pelo formulário." }, { title: "Propomos passeios e horários", text: "A Mila sugere passeios para os seus dias, com preço e condições." }, { title: "Você decide", text: "Reserve o que gostar. Os passeios são operados por guias e agências de cada cidade." }] },
    { id: "equipo", status: "pendiente", title: "Quem atende", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: { title: "Ou deixe seus dados", text: "Escrevemos para seu e-mail (ou WhatsApp, se informar).", name: "Nome", email: "E-mail", phone: "WhatsApp (opcional)", destination: "Para onde quer ir?", destinationHint: "Cidade ou país", when: "Quando? (opcional)", whenHint: "Por exemplo: março, 8 dias", message: "Algo mais (opcional)", consentA: "Li e aceito o", consentLink: "Aviso de privacidade", send: "Enviar", sending: "Enviando…", sent: "Recebemos seus dados.", sentText: "A Mila confirma por e-mail. Se quiser uma resposta mais rápida, escreva para ela pelo WhatsApp.", errorGeneric: "Não foi possível enviar. Revise os dados ou escreva pelo WhatsApp.", errorUnavailable: "O formulário não está disponível agora. Escreva pelo WhatsApp.", fallback: "Escreva pelo WhatsApp" },
};

const FR: AdvisorCopy = {
  ...EN,
  eyebrow: "Assistante IA", h1: "Parlez à Mila", lead: "Dites-nous où vous allez et pour combien de jours. Mila, notre assistante de voyage dotée d’intelligence artificielle, vous propose des visites et des horaires sur mesure.", breadcrumbHome: "Accueil",
  wa: { title: "Écrivez-nous sur WhatsApp", text: "Le moyen le plus rapide : Mila répond à toute heure.", cta: "Écrire à Mila", prefill: "Bonjour Mila, je souhaite de l’aide pour composer mon voyage.", hours: "Notre équipe l’épaule de 10 h à 14 h et de 16 h à 20 h." },
  blocks: [
    { id: "como-funciona", status: "aprobado", title: "Comment ça marche", items: [{ title: "Racontez-nous votre voyage", text: "Destination, dates et nombre de personnes. Sur WhatsApp ou via le formulaire." }, { title: "Nous proposons visites et horaires", text: "Mila suggère des visites pour vos jours, avec leur prix et leurs conditions." }, { title: "Vous décidez", text: "Réservez ce qui vous plaît. Les visites sont assurées par des guides et des agences de chaque ville." }] },
    { id: "equipo", status: "pendiente", title: "Qui vous répond", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: { title: "Ou laissez-nous vos coordonnées", text: "Nous vous écrivons par e-mail (ou WhatsApp, si vous l’indiquez).", name: "Nom", email: "E-mail", phone: "WhatsApp (facultatif)", destination: "Où voulez-vous aller ?", destinationHint: "Ville ou pays", when: "Quand ? (facultatif)", whenHint: "Par exemple : mars, 8 jours", message: "Autre chose (facultatif)", consentA: "J’ai lu et j’accepte l’", consentLink: "Avis de confidentialité", send: "Envoyer", sending: "Envoi…", sent: "Nous avons reçu vos coordonnées.", sentText: "Mila vous le confirme par e-mail. Pour une réponse plus rapide, écrivez-lui sur WhatsApp.", errorGeneric: "Envoi impossible. Vérifiez les données ou écrivez-nous sur WhatsApp.", errorUnavailable: "Le formulaire est indisponible pour le moment. Écrivez-nous sur WhatsApp.", fallback: "Écrivez-nous sur WhatsApp" },
};

const DE: AdvisorCopy = {
  ...EN,
  eyebrow: "KI-Assistentin", h1: "Sprich mit Mila", lead: "Sag uns, wohin du reist und wie viele Tage du hast. Mila, unsere Reiseassistentin mit künstlicher Intelligenz, schlägt dir passende Touren und Uhrzeiten vor.", breadcrumbHome: "Startseite",
  wa: { title: "Schreib uns auf WhatsApp", text: "Der schnellste Weg: Mila antwortet zu jeder Zeit.", cta: "Mila schreiben", prefill: "Hallo Mila, ich möchte Hilfe bei der Planung meiner Reise.", hours: "Unser Team unterstützt sie von 10:00 bis 14:00 und von 16:00 bis 20:00 Uhr." },
  blocks: [
    { id: "como-funciona", status: "aprobado", title: "So funktioniert es", items: [{ title: "Du erzählst von deiner Reise", text: "Ziel, Daten und Personenzahl. Auf WhatsApp oder über das Formular." }, { title: "Wir schlagen Touren und Zeiten vor", text: "Mila schlägt Touren für deine Tage vor, mit Preis und Bedingungen." }, { title: "Du entscheidest", text: "Buche, was dir gefällt. Die Touren führen Guides und Agenturen vor Ort durch." }] },
    { id: "equipo", status: "pendiente", title: "Wer dir hilft", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: { title: "Oder hinterlasse deine Daten", text: "Wir schreiben dir per E-Mail (oder WhatsApp, wenn du es angibst).", name: "Name", email: "E-Mail", phone: "WhatsApp (optional)", destination: "Wohin möchtest du reisen?", destinationHint: "Stadt oder Land", when: "Wann? (optional)", whenHint: "Zum Beispiel: März, 8 Tage", message: "Sonst noch etwas (optional)", consentA: "Ich habe gelesen und akzeptiere den", consentLink: "Datenschutzhinweis", send: "Senden", sending: "Wird gesendet…", sent: "Wir haben deine Daten erhalten.", sentText: "Mila bestätigt es dir per E-Mail. Für eine schnellere Antwort schreib ihr auf WhatsApp.", errorGeneric: "Senden nicht möglich. Prüfe die Angaben oder schreib uns auf WhatsApp.", errorUnavailable: "Das Formular ist gerade nicht verfügbar. Schreib uns auf WhatsApp.", fallback: "Schreib uns auf WhatsApp" },
};

const IT: AdvisorCopy = {
  ...EN,
  eyebrow: "Assistente con IA", h1: "Parla con Mila", lead: "Dicci dove vai e quanti giorni hai. Mila, la nostra assistente di viaggio con intelligenza artificiale, ti propone tour e orari su misura.", breadcrumbHome: "Home",
  wa: { title: "Scrivici su WhatsApp", text: "È il modo più rapido: Mila risponde a qualsiasi ora.", cta: "Scrivi a Mila", prefill: "Ciao Mila, vorrei aiuto per comporre il mio viaggio.", hours: "Il nostro team la affianca dalle 10:00 alle 14:00 e dalle 16:00 alle 20:00." },
  blocks: [
    { id: "como-funciona", status: "aprobado", title: "Come funziona", items: [{ title: "Ci racconti il viaggio", text: "Destinazione, date e numero di persone. Su WhatsApp o con il modulo." }, { title: "Ti proponiamo tour e orari", text: "Mila suggerisce tour per i tuoi giorni, con prezzo e condizioni." }, { title: "Decidi tu", text: "Prenoti ciò che ti piace. I tour sono gestiti da guide e agenzie di ogni città." }] },
    { id: "equipo", status: "pendiente", title: "Chi ti segue", items: [{ title: "[PO: advisor]", text: "[PO: permiso]" }] },
  ],
  form: { title: "Oppure lasciaci i tuoi dati", text: "Ti scriviamo via e-mail (o su WhatsApp, se ce lo lasci).", name: "Nome", email: "E-mail", phone: "WhatsApp (facoltativo)", destination: "Dove vuoi andare?", destinationHint: "Città o paese", when: "Quando? (facoltativo)", whenHint: "Per esempio: marzo, 8 giorni", message: "Altro (facoltativo)", consentA: "Ho letto e accetto l’", consentLink: "Informativa sulla privacy", send: "Invia", sending: "Invio…", sent: "Abbiamo ricevuto i tuoi dati.", sentText: "Mila te lo conferma via e-mail. Per una risposta più rapida, scrivile su WhatsApp.", errorGeneric: "Invio non riuscito. Controlla i dati o scrivici su WhatsApp.", errorUnavailable: "Il modulo non è disponibile ora. Scrivici su WhatsApp.", fallback: "Scrivici su WhatsApp" },
};

export function advisorCopy(lang: string): AdvisorCopy {
  return ({ es: ES, pt: PT, fr: FR, de: DE, it: IT } as Record<string, AdvisorCopy>)[lang] ?? EN; // REQ-11931
}

// REQ-250: solo bloques aprobados y sin huecos [PO: …].
export function visibleAdvisorBlocks(c: AdvisorCopy): AdvisorBlock[] {
  return c.blocks.filter((b) => b.status === "aprobado" && !textsOf(b).some((t) => t.includes("[PO:")));
}

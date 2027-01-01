/**
 * REQ-249: copy de /contacto (es/en). Puro. Solo canales que existen hoy: WhatsApp (+52 1 55 3649 0320) e
 * info@travelpuzzle.com.mx (D5: un solo correo público). Sin domicilio (D4) y sin enlace para llamadas.
 * El horario es el que ya dice /ayuda; los días quedan pendientes del PO.
 */
import { TOPIC_VALUES } from "../schemas/message";

export const TOPICS = TOPIC_VALUES;
type Topic = (typeof TOPICS)[number];

export interface ContactCopy {
  eyebrow: string;
  h1: string;
  lead: string;
  breadcrumbHome: string;
  meta: { title: string; description: string };
  wa: { title: string; text: string; cta: string; prefill: string };
  email: { title: string; text: string; subject: string };
  hours: { title: string; text: string };
  socials: { title: string };
  booked: { title: string; text: string; help: string };
  privacy: { text: string; link: string };
  form: {
    title: string; text: string; name: string; email: string; phone: string; phoneHint: string; topic: string;
    topics: Record<Topic, string>; message: string; consentA: string; consentLink: string; send: string; sending: string;
    sent: string; sentText: string; sentWa: string; sentWaCta: string; sentWaMail: string; errorGeneric: string; errorUnavailable: string; fallback: string;
  };
}

const ES: ContactCopy = {
  eyebrow: "Contacto",
  h1: "Contacto",
  lead: "¿Tienes una duda o quieres que te armemos tu viaje? Escríbenos. Te responde una persona de Travel Puzzle.",
  breadcrumbHome: "Inicio",
  meta: {
    title: "Contacto",
    description: "Contacta a Travel Puzzle por WhatsApp (+52 1 55 3649 0320) o en info@travelpuzzle.com.mx, de 10:00 a 14:00 y de 16:00 a 20:00 horas. Te armamos tu viaje.",
  },
  wa: { title: "Escríbenos por WhatsApp", text: "La forma más rápida. Cuéntanos a dónde vas y cuántos días tienes.", cta: "Abrir WhatsApp", prefill: "Hola Travel Puzzle, tengo una pregunta: " },
  email: { title: "Correo", text: "Para dudas o temas de tu reserva.", subject: "Contacto desde el sitio" },
  hours: { title: "Horario", text: "De 10:00 a 14:00 y de 16:00 a 20:00 horas (hora del centro de México)." }, // REQ-12364
  socials: { title: "Síguenos" },
  booked: {
    title: "¿Ya reservaste?",
    text: "Toda la información de tu reserva está en el enlace de tu correo de confirmación.",
    help: "Ver preguntas frecuentes",
  },
  privacy: { text: "Para ejercer tus derechos ARCO escribe a info@travelpuzzle.com.mx con el asunto «Derechos ARCO».", link: "Aviso de privacidad" },
  form: {
    title: "Envíanos un mensaje",
    text: "Te respondemos al correo que nos des.",
    name: "Nombre",
    email: "Correo",
    phone: "Teléfono (opcional)",
    phoneHint: "Si prefieres que te escribamos por WhatsApp.",
    topic: "Tema",
    topics: { viaje: "Quiero armar un viaje", reserva: "Tengo una reserva", otro: "Otro tema" },
    message: "Mensaje",
    consentA: "Leí y acepto el",
    consentLink: "Aviso de privacidad",
    send: "Enviar mensaje",
    sending: "Enviando…",
    sent: "Recibimos tu mensaje.",
    sentText: "Te respondemos al correo que nos diste, de 10:00 a 14:00 y de 16:00 a 20:00 horas.",
    // REQ-11178: con WhatsApp, el viajero sigue la conversación con Mila (él la inicia; sin plantilla pagada).
    sentWa: "Para atenderte ahora, sigue por WhatsApp: tu mensaje ya va escrito y Mila, nuestra asistente virtual, te contesta ahí.",
    sentWaCta: "Seguir por WhatsApp con Mila",
    sentWaMail: "Si prefieres, te respondemos al correo que nos diste, de 10:00 a 14:00 y de 16:00 a 20:00 horas.",
    errorGeneric: "No se pudo enviar. Revisa los datos o escríbenos por WhatsApp.",
    errorUnavailable: "El formulario no está disponible ahora. Escríbenos por WhatsApp o por correo.",
    fallback: "Escríbenos por WhatsApp",
  },
};

const EN: ContactCopy = {
  ...ES,
  eyebrow: "Contact",
  h1: "Contact",
  lead: "Have a question or want us to build your trip? Write to us. A person from Travel Puzzle will reply.",
  breadcrumbHome: "Home",
  wa: { title: "Message us on WhatsApp", text: "The fastest way. Tell us where you're going and how many days you have.", cta: "Open WhatsApp", prefill: "Hi Travel Puzzle, I have a question: " },
  email: { title: "Email", text: "For questions or anything about your booking.", subject: "Contact from the website" },
  hours: { title: "Hours", text: "From 10:00 to 14:00 and 16:00 to 20:00 (Mexico City time)." }, // REQ-12364
  socials: { title: "Follow us" },
  booked: { title: "Already booked?", text: "All your booking details are in the link in your confirmation email.", help: "See frequently asked questions" },
  privacy: { text: "To exercise your ARCO rights, write to info@travelpuzzle.com.mx with the subject «Derechos ARCO».", link: "Privacy notice" },
  form: {
    title: "Send us a message",
    text: "We'll reply to the email you give us.",
    name: "Name",
    email: "Email",
    phone: "Phone (optional)",
    phoneHint: "If you'd rather we write to you on WhatsApp.",
    topic: "Topic",
    topics: { viaje: "I want to plan a trip", reserva: "I have a booking", otro: "Something else" },
    message: "Message",
    consentA: "I have read and accept the",
    consentLink: "Privacy notice",
    send: "Send message",
    sending: "Sending…",
    sent: "We got your message.",
    sentText: "We'll reply to the email you gave us, from 10:00 to 14:00 and 16:00 to 20:00.",
    sentWa: "To get help now, continue on WhatsApp: your message is already written and Mila, our virtual assistant, will reply there.",
    sentWaCta: "Continue on WhatsApp with Mila",
    sentWaMail: "If you prefer, we'll reply to the email you gave us, from 10:00 to 14:00 and 16:00 to 20:00.",
    errorGeneric: "It couldn't be sent. Check your details or message us on WhatsApp.",
    errorUnavailable: "The form isn't available right now. Message us on WhatsApp or by email.",
    fallback: "Message us on WhatsApp",
  },
};

const PT: ContactCopy = {
  ...EN,
  eyebrow: "Contato", h1: "Contato", lead: "Tem uma dúvida ou quer que montemos sua viagem? Escreva para nós. Uma pessoa da Travel Puzzle responde.", breadcrumbHome: "Início",
  wa: { title: "Escreva pelo WhatsApp", text: "A forma mais rápida. Conte para onde vai e quantos dias tem.", cta: "Abrir WhatsApp", prefill: "Olá Travel Puzzle, tenho uma pergunta: " },
  email: { title: "E-mail", text: "Para dúvidas ou assuntos da sua reserva.", subject: "Contato pelo site" },
  hours: { title: "Horário", text: "Das 10:00 às 14:00 e das 16:00 às 20:00 (horário da Cidade do México)." }, // REQ-12364
  socials: { title: "Siga-nos" },
  booked: { title: "Já reservou?", text: "Todas as informações da reserva estão no link do e-mail de confirmação.", help: "Ver perguntas frequentes" },
  privacy: { text: "Para exercer seus direitos ARCO, escreva para info@travelpuzzle.com.mx com o assunto «Derechos ARCO».", link: "Aviso de privacidade" },
  form: { title: "Envie uma mensagem", text: "Respondemos no e-mail que você informar.", name: "Nome", email: "E-mail", phone: "Telefone (opcional)", phoneHint: "Se preferir que escrevamos pelo WhatsApp.", topic: "Assunto", topics: { viaje: "Quero montar uma viagem", reserva: "Tenho uma reserva", otro: "Outro assunto" }, message: "Mensagem", consentA: "Li e aceito o", consentLink: "Aviso de privacidade", send: "Enviar mensagem", sending: "Enviando…", sent: "Recebemos sua mensagem.", sentText: "Respondemos no e-mail informado, das 10:00 às 14:00 e das 16:00 às 20:00.", sentWa: "Para atendimento agora, continue no WhatsApp: sua mensagem já está escrita e a Mila, nossa assistente virtual, responde ali.", sentWaCta: "Continuar no WhatsApp com a Mila", sentWaMail: "Se preferir, respondemos no e-mail informado, das 10:00 às 14:00 e das 16:00 às 20:00.", errorGeneric: "Não foi possível enviar. Revise os dados ou escreva pelo WhatsApp.", errorUnavailable: "O formulário não está disponível agora. Escreva pelo WhatsApp ou por e-mail.", fallback: "Escreva pelo WhatsApp" },
};

const FR: ContactCopy = {
  ...EN,
  eyebrow: "Contact", h1: "Contact", lead: "Une question ou envie que nous composions votre voyage ? Écrivez-nous. Une personne de Travel Puzzle vous répond.", breadcrumbHome: "Accueil",
  wa: { title: "Écrivez-nous sur WhatsApp", text: "Le plus rapide. Dites-nous où vous allez et pour combien de jours.", cta: "Ouvrir WhatsApp", prefill: "Bonjour Travel Puzzle, j’ai une question : " },
  email: { title: "E-mail", text: "Pour vos questions ou votre réservation.", subject: "Contact depuis le site" },
  hours: { title: "Horaires", text: "De 10 h à 14 h et de 16 h à 20 h (heure de Mexico)." }, // REQ-12364
  socials: { title: "Suivez-nous" },
  booked: { title: "Déjà réservé ?", text: "Toutes les informations de votre réservation sont dans le lien de l’e-mail de confirmation.", help: "Voir les questions fréquentes" },
  privacy: { text: "Pour exercer vos droits ARCO, écrivez à info@travelpuzzle.com.mx avec l’objet « Derechos ARCO ».", link: "Avis de confidentialité" },
  form: { title: "Envoyez-nous un message", text: "Nous répondons à l’e-mail indiqué.", name: "Nom", email: "E-mail", phone: "Téléphone (facultatif)", phoneHint: "Si vous préférez que nous vous écrivions sur WhatsApp.", topic: "Sujet", topics: { viaje: "Je veux composer un voyage", reserva: "J’ai une réservation", otro: "Autre sujet" }, message: "Message", consentA: "J’ai lu et j’accepte l’", consentLink: "Avis de confidentialité", send: "Envoyer le message", sending: "Envoi…", sent: "Nous avons reçu votre message.", sentText: "Nous répondons à l’e-mail indiqué, de 10 h à 14 h et de 16 h à 20 h.", sentWa: "Pour une aide immédiate, continuez sur WhatsApp : votre message est déjà rédigé et Mila, notre assistante virtuelle, vous y répond.", sentWaCta: "Continuer sur WhatsApp avec Mila", sentWaMail: "Si vous préférez, nous répondons à l’e-mail indiqué, de 10 h à 14 h et de 16 h à 20 h.", errorGeneric: "Envoi impossible. Vérifiez les données ou écrivez-nous sur WhatsApp.", errorUnavailable: "Le formulaire est indisponible pour le moment. Écrivez-nous sur WhatsApp ou par e-mail.", fallback: "Écrivez-nous sur WhatsApp" },
};

const DE: ContactCopy = {
  ...EN,
  eyebrow: "Kontakt", h1: "Kontakt", lead: "Haben Sie eine Frage oder sollen wir Ihre Reise zusammenstellen? Schreiben Sie uns. Eine Person von Travel Puzzle antwortet Ihnen.", breadcrumbHome: "Startseite",
  wa: { title: "Schreiben Sie uns auf WhatsApp", text: "Der schnellste Weg. Sagen Sie uns, wohin Sie reisen und wie viele Tage Sie haben.", cta: "WhatsApp öffnen", prefill: "Hallo Travel Puzzle, ich habe eine Frage: " },
  email: { title: "E-Mail", text: "Für Fragen oder Ihre Buchung.", subject: "Kontakt über die Website" },
  hours: { title: "Zeiten", text: "Von 10:00 bis 14:00 und von 16:00 bis 20:00 Uhr (Ortszeit Mexiko-Stadt)." }, // REQ-12364
  socials: { title: "Folge uns" },
  booked: { title: "Schon gebucht?", text: "Alle Infos zu Ihrer Buchung stehen im Link Ihrer Bestätigungs-E-Mail.", help: "Häufige Fragen ansehen" },
  privacy: { text: "Um Ihre ARCO-Rechte auszuüben, schreiben Sie an info@travelpuzzle.com.mx mit dem Betreff «Derechos ARCO».", link: "Datenschutzhinweis" },
  form: { title: "Senden Sie uns eine Nachricht", text: "Wir antworten an die E-Mail, die Sie angeben.", name: "Name", email: "E-Mail", phone: "Telefon (optional)", phoneHint: "Falls wir Ihnen lieber auf WhatsApp schreiben sollen.", topic: "Thema", topics: { viaje: "Ich möchte eine Reise planen", reserva: "Ich habe eine Buchung", otro: "Anderes Thema" }, message: "Nachricht", consentA: "Ich habe gelesen und akzeptiere den", consentLink: "Datenschutzhinweis", send: "Nachricht senden", sending: "Wird gesendet…", sent: "Wir haben Ihre Nachricht erhalten.", sentText: "Wir antworten an Ihre E-Mail, von 10:00 bis 14:00 und von 16:00 bis 20:00 Uhr.", sentWa: "Für sofortige Hilfe geht es auf WhatsApp weiter: Ihre Nachricht ist schon geschrieben und Mila, unsere virtuelle Assistentin, antwortet Ihnen dort.", sentWaCta: "Auf WhatsApp mit Mila weiter", sentWaMail: "Wenn Sie möchten, antworten wir an Ihre E-Mail, von 10:00 bis 14:00 und von 16:00 bis 20:00 Uhr.", errorGeneric: "Senden nicht möglich. Prüfen Sie die Angaben oder schreiben Sie uns auf WhatsApp.", errorUnavailable: "Das Formular ist gerade nicht verfügbar. Schreiben Sie uns auf WhatsApp oder per E-Mail.", fallback: "Schreiben Sie uns auf WhatsApp" },
};

const IT: ContactCopy = {
  ...EN,
  eyebrow: "Contatti", h1: "Contatti", lead: "Hai un dubbio o vuoi che componiamo il tuo viaggio? Scrivici. Ti risponde una persona di Travel Puzzle.", breadcrumbHome: "Home",
  wa: { title: "Scrivici su WhatsApp", text: "Il modo più rapido. Dicci dove vai e quanti giorni hai.", cta: "Apri WhatsApp", prefill: "Ciao Travel Puzzle, ho una domanda: " },
  email: { title: "E-mail", text: "Per dubbi o questioni sulla tua prenotazione.", subject: "Contatto dal sito" },
  hours: { title: "Orari", text: "Dalle 10:00 alle 14:00 e dalle 16:00 alle 20:00 (ora di Città del Messico)." }, // REQ-12364
  socials: { title: "Seguici" },
  booked: { title: "Hai già prenotato?", text: "Tutte le informazioni della prenotazione sono nel link dell’e-mail di conferma.", help: "Vedi le domande frequenti" },
  privacy: { text: "Per esercitare i tuoi diritti ARCO scrivi a info@travelpuzzle.com.mx con oggetto «Derechos ARCO».", link: "Informativa sulla privacy" },
  form: { title: "Inviaci un messaggio", text: "Rispondiamo all’e-mail che ci indichi.", name: "Nome", email: "E-mail", phone: "Telefono (facoltativo)", phoneHint: "Se preferisci che ti scriviamo su WhatsApp.", topic: "Argomento", topics: { viaje: "Voglio organizzare un viaggio", reserva: "Ho una prenotazione", otro: "Altro" }, message: "Messaggio", consentA: "Ho letto e accetto l’", consentLink: "Informativa sulla privacy", send: "Invia messaggio", sending: "Invio…", sent: "Abbiamo ricevuto il tuo messaggio.", sentText: "Rispondiamo all’e-mail indicata, dalle 10:00 alle 14:00 e dalle 16:00 alle 20:00.", sentWa: "Per assistenza immediata continua su WhatsApp: il messaggio è già scritto e Mila, la nostra assistente virtuale, ti risponde lì.", sentWaCta: "Continua su WhatsApp con Mila", sentWaMail: "Se preferisci, rispondiamo all’e-mail indicata, dalle 10:00 alle 14:00 e dalle 16:00 alle 20:00.", errorGeneric: "Invio non riuscito. Controlla i dati o scrivici su WhatsApp.", errorUnavailable: "Il modulo non è disponibile ora. Scrivici su WhatsApp o per e-mail.", fallback: "Scrivici su WhatsApp" },
};

export function contactCopy(lang: string): ContactCopy {
  return ({ es: ES, pt: PT, fr: FR, de: DE, it: IT } as Record<string, ContactCopy>)[lang] ?? EN; // REQ-11931
}

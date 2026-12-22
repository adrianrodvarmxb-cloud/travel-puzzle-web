/**
 * REQ-11732 · Textos del formulario «Datos para el operador» en los 6 idiomas del sitio. En el correo al operador siguen
 * las etiquetas de `solicitud.ts` (español o inglés). El español es el que ya veía «Mi cuenta» (REQ-11667). Puro.
 */
import type { CartLang } from "@/cart/lib/copy";
import type { DatoReserva } from "./config";

export interface DatosCopy {
  titulo: string; reserva: string; operador: string; intro: (operador: string) => string; volver: string; volverViaje: string; mandar: string;
  ok: string; error: string; campoMal: (campo: string) => string; sinPermiso: string; permiso: string; /** REQ-10793: texto del dictamen §E, casilla aparte. */ permisoSensibles: string; aviso: string;
  campos: Record<DatoReserva, string>; ayuda: Partial<Record<DatoReserva, string>>;
  /** REQ-11770: una tarjeta por viajero. */
  obligatorios: string;
  viajero: (n: number) => string; porViajero: { nombre: string; numero: string; nacionalidad: string; vence: string };
}

const COPY: Record<CartLang, DatosCopy> = {
  es: {
    titulo: "Datos para el operador", reserva: "Reserva", operador: "El operador", intro: (o) => `${o} necesita estos datos para tu reserva. Se los mandamos directo por el hilo de tu reserva y no se guardan en nuestro sitio.`,
    volver: "Volver a Mis reservas", volverViaje: "Volver a mi viaje", mandar: "Mandar al operador",
    ok: "Listo: le mandamos tus datos al operador por el hilo de tu reserva. No los guardamos en nuestro sitio.", error: "No pudimos mandarlos ahora. Inténtalo en unos minutos o escríbele a Mila.",
    campoMal: (c) => `Falta o sobra texto en «${c}».`, sinPermiso: "Para mandarlos necesitamos tu autorización (las casillas del formulario).",
    permiso: "Autorizo que Travel Puzzle le comparta estos datos al operador solo para esta reserva.",
    permisoSensibles: "Consiento expresamente que Travel Puzzle trate y transfiera al operador turístico responsable los datos sobre alergias, condiciones médicas, movilidad o necesidades especiales que aquí proporciono, exclusivamente para gestionar las adecuaciones solicitadas en mi servicio.", aviso: "Aviso de privacidad",
    campos: { nombres: "Nombres de los viajeros", pasaporte: "Pasaportes", documento: "Documento de identidad", fechas: "Fechas", vuelos: "Vuelos", dieta: "Alimentación especial", necesidades: "Necesidades especiales", habitaciones: "Habitaciones", regimen: "Régimen de comidas", recogida: "Punto de recogida", contacto: "Contacto del viajero" },
    ayuda: { pasaporte: "Nombre como aparece en el pasaporte, número, nacionalidad y vencimiento de cada viajero.", documento: "Tipo y número de documento de cada viajero.", vuelos: "Aerolínea, número de vuelo, fecha y hora de llegada y salida.", dieta: "Alergias o alimentación especial. Si no hay, escribe «Ninguna».", necesidades: "Movilidad reducida u otra necesidad. Si no hay, escribe «Ninguna».", habitaciones: "Cuántas habitaciones y de qué tipo (doble, dos camas, sencilla).", regimen: "Plan de comidas que prefieres, si el viaje lo ofrece.", contacto: "Teléfono o correo de contacto durante el viaje." },
    viajero: (n) => `Viajero ${n}`, porViajero: { nombre: "Nombre completo, como en el documento", numero: "Número de documento", nacionalidad: "Nacionalidad", vence: "Vence" },
    obligatorios: "Todos los campos son obligatorios.",
  },
  en: {
    titulo: "Details for the operator", reserva: "Booking", operador: "The operator", intro: (o) => `${o} needs these details for your booking. We send them straight to the operator with your booking and do not store them on our site.`,
    volver: "Back to My bookings", volverViaje: "Back to my trip", mandar: "Send to the operator",
    ok: "Done: we sent your details to the operator with your booking. We do not store them on our site.", error: "We could not send them right now. Try again in a few minutes or message Mila.",
    campoMal: (c) => `“${c}” is empty or too long.`, sinPermiso: "We need your permission to send them (the checkboxes in the form).",
    permiso: "I authorize Travel Puzzle to share these details with the operator for this booking only.",
    permisoSensibles: "I expressly consent to Travel Puzzle processing the details about allergies, medical conditions, mobility or special needs that I provide here and transferring them to the responsible tour operator, solely to arrange the adjustments I request for my service.", aviso: "Privacy notice",
    campos: { nombres: "Travelers' names", pasaporte: "Passports", documento: "ID document", fechas: "Dates", vuelos: "Flights", dieta: "Dietary requirements", necesidades: "Special needs", habitaciones: "Rooms", regimen: "Meal plan", recogida: "Pick-up point", contacto: "Traveler contact" },
    ayuda: { pasaporte: "Name as shown in the passport, number, nationality and expiry date of each traveler.", documento: "Type and number of each traveler's document.", vuelos: "Airline, flight number, date and time of arrival and departure.", dieta: "Allergies or special diet. If none, write “None”.", necesidades: "Reduced mobility or any other need. If none, write “None”.", habitaciones: "How many rooms and which type (double, twin, single).", regimen: "The meal plan you prefer, if the trip offers it.", contacto: "Phone or email to reach you during the trip." },
    viajero: (n) => `Traveler ${n}`, porViajero: { nombre: "Full name, as in the document", numero: "Document number", nacionalidad: "Nationality", vence: "Expiry date" },
    obligatorios: "All fields are required.",
  },
  pt: {
    titulo: "Dados para o operador", reserva: "Reserva", operador: "O operador", intro: (o) => `${o} precisa destes dados para a sua reserva. Nós os enviamos direto ao operador com a sua reserva e não os guardamos no nosso site.`,
    volver: "Voltar para Minhas reservas", volverViaje: "Voltar para minha viagem", mandar: "Enviar ao operador",
    ok: "Pronto: enviamos seus dados ao operador com a sua reserva. Não os guardamos no nosso site.", error: "Não conseguimos enviar agora. Tente em alguns minutos ou escreva para a Mila.",
    campoMal: (c) => `«${c}» está vazio ou é longo demais.`, sinPermiso: "Para enviar, precisamos da sua autorização (as caixas do formulário).",
    permiso: "Autorizo a Travel Puzzle a compartilhar estes dados com o operador somente para esta reserva.",
    permisoSensibles: "Consinto expressamente que a Travel Puzzle trate e transfira ao operador turístico responsável os dados sobre alergias, condições médicas, mobilidade ou necessidades especiais que forneço aqui, exclusivamente para gerenciar as adequações solicitadas no meu serviço.", aviso: "Aviso de privacidade",
    campos: { nombres: "Nomes dos viajantes", pasaporte: "Passaportes", documento: "Documento de identidade", fechas: "Datas", vuelos: "Voos", dieta: "Alimentação especial", necesidades: "Necessidades especiais", habitaciones: "Quartos", regimen: "Plano de refeições", recogida: "Ponto de encontro", contacto: "Contato do viajante" },
    ayuda: { pasaporte: "Nome como aparece no passaporte, número, nacionalidade e validade de cada viajante.", documento: "Tipo e número do documento de cada viajante.", vuelos: "Companhia aérea, número do voo, data e hora de chegada e de partida.", dieta: "Alergias ou alimentação especial. Se não houver, escreva «Nenhuma».", necesidades: "Mobilidade reduzida ou outra necessidade. Se não houver, escreva «Nenhuma».", habitaciones: "Quantos quartos e de que tipo (casal, duas camas, individual).", regimen: "O plano de refeições que você prefere, se a viagem oferecer.", contacto: "Telefone ou e-mail de contato durante a viagem." },
    viajero: (n) => `Viajante ${n}`, porViajero: { nombre: "Nome completo, como no documento", numero: "Número do documento", nacionalidad: "Nacionalidade", vence: "Validade" },
    obligatorios: "Todos os campos são obrigatórios.",
  },
  fr: {
    titulo: "Informations pour l'opérateur", reserva: "Réservation", operador: "L'opérateur", intro: (o) => `${o} a besoin de ces informations pour votre réservation. Nous les lui envoyons directement avec votre réservation et ne les conservons pas sur notre site.`,
    volver: "Retour à Mes réservations", volverViaje: "Retour à mon voyage", mandar: "Envoyer à l'opérateur",
    ok: "C'est fait : nous avons envoyé vos informations à l'opérateur avec votre réservation. Nous ne les conservons pas sur notre site.", error: "Nous n'avons pas pu les envoyer. Réessayez dans quelques minutes ou écrivez à Mila.",
    campoMal: (c) => `« ${c} » est vide ou trop long.`, sinPermiso: "Pour les envoyer, il nous faut votre autorisation (les cases du formulaire).",
    permiso: "J'autorise Travel Puzzle à communiquer ces informations à l'opérateur pour cette réservation uniquement.",
    permisoSensibles: "Je consens expressément à ce que Travel Puzzle traite et transfère à l'opérateur touristique responsable les données sur les allergies, l'état de santé, la mobilité ou les besoins particuliers que je fournis ici, exclusivement pour gérer les adaptations demandées pour ma prestation.", aviso: "Avis de confidentialité",
    campos: { nombres: "Noms des voyageurs", pasaporte: "Passeports", documento: "Pièce d'identité", fechas: "Dates", vuelos: "Vols", dieta: "Régime alimentaire", necesidades: "Besoins particuliers", habitaciones: "Chambres", regimen: "Formule de repas", recogida: "Point de prise en charge", contacto: "Contact du voyageur" },
    ayuda: { pasaporte: "Nom tel qu'il figure sur le passeport, numéro, nationalité et date d'expiration de chaque voyageur.", documento: "Type et numéro de la pièce de chaque voyageur.", vuelos: "Compagnie, numéro de vol, date et heure d'arrivée et de départ.", dieta: "Allergies ou régime particulier. Sinon, écrivez « Aucun ».", necesidades: "Mobilité réduite ou autre besoin. Sinon, écrivez « Aucun ».", habitaciones: "Nombre et type de chambres (double, lits jumeaux, simple).", regimen: "La formule de repas souhaitée, si le voyage la propose.", contacto: "Téléphone ou e-mail pour vous joindre pendant le voyage." },
    viajero: (n) => `Voyageur ${n}`, porViajero: { nombre: "Nom complet, comme sur la pièce", numero: "Numéro de la pièce", nacionalidad: "Nationalité", vence: "Date d'expiration" },
    obligatorios: "Tous les champs sont obligatoires.",
  },
  it: {
    titulo: "Dati per l'operatore", reserva: "Prenotazione", operador: "L'operatore", intro: (o) => `${o} ha bisogno di questi dati per la tua prenotazione. Li inviamo direttamente all'operatore con la tua prenotazione e non li conserviamo sul nostro sito.`,
    volver: "Torna a Le mie prenotazioni", volverViaje: "Torna al mio viaggio", mandar: "Invia all'operatore",
    ok: "Fatto: abbiamo inviato i tuoi dati all'operatore con la tua prenotazione. Non li conserviamo sul nostro sito.", error: "Non siamo riusciti a inviarli. Riprova tra qualche minuto o scrivi a Mila.",
    campoMal: (c) => `«${c}» è vuoto o troppo lungo.`, sinPermiso: "Per inviarli ci serve la tua autorizzazione (le caselle del modulo).",
    permiso: "Autorizzo Travel Puzzle a condividere questi dati con l'operatore solo per questa prenotazione.",
    permisoSensibles: "Acconsento espressamente a che Travel Puzzle tratti e trasferisca all'operatore turistico responsabile i dati su allergie, condizioni mediche, mobilità o esigenze particolari che fornisco qui, esclusivamente per gestire gli adattamenti richiesti per il mio servizio.", aviso: "Informativa sulla privacy",
    campos: { nombres: "Nomi dei viaggiatori", pasaporte: "Passaporti", documento: "Documento d'identità", fechas: "Date", vuelos: "Voli", dieta: "Alimentazione speciale", necesidades: "Esigenze particolari", habitaciones: "Camere", regimen: "Trattamento pasti", recogida: "Punto di ritiro", contacto: "Contatto del viaggiatore" },
    ayuda: { pasaporte: "Nome come appare sul passaporto, numero, nazionalità e scadenza di ogni viaggiatore.", documento: "Tipo e numero del documento di ogni viaggiatore.", vuelos: "Compagnia aerea, numero del volo, data e ora di arrivo e di partenza.", dieta: "Allergie o alimentazione speciale. Se non ce ne sono, scrivi «Nessuna».", necesidades: "Mobilità ridotta o altra esigenza. Se non ce ne sono, scrivi «Nessuna».", habitaciones: "Quante camere e di che tipo (doppia, due letti, singola).", regimen: "Il trattamento pasti che preferisci, se il viaggio lo offre.", contacto: "Telefono o email per contattarti durante il viaggio." },
    viajero: (n) => `Viaggiatore ${n}`, porViajero: { nombre: "Nome completo, come sul documento", numero: "Numero del documento", nacionalidad: "Nazionalità", vence: "Scadenza" },
    obligatorios: "Tutti i campi sono obbligatori.",
  },
  de: {
    titulo: "Angaben für den Veranstalter", reserva: "Buchung", operador: "Der Veranstalter", intro: (o) => `${o} benötigt diese Angaben für deine Buchung. Wir senden sie direkt mit deiner Buchung an den Veranstalter und speichern sie nicht auf unserer Website.`,
    volver: "Zurück zu Meine Buchungen", volverViaje: "Zurück zu meiner Reise", mandar: "An den Veranstalter senden",
    ok: "Fertig: Wir haben deine Angaben mit deiner Buchung an den Veranstalter gesendet. Wir speichern sie nicht auf unserer Website.", error: "Wir konnten sie gerade nicht senden. Versuche es in einigen Minuten erneut oder schreib Mila.",
    campoMal: (c) => `„${c}“ ist leer oder zu lang.`, sinPermiso: "Zum Senden brauchen wir deine Einwilligung (die Kästchen im Formular).",
    permiso: "Ich willige ein, dass Travel Puzzle diese Angaben nur für diese Buchung an den Veranstalter weitergibt.",
    permisoSensibles: "Ich willige ausdrücklich ein, dass Travel Puzzle die hier gemachten Angaben zu Allergien, Erkrankungen, Mobilität oder besonderen Bedürfnissen verarbeitet und an den verantwortlichen Reiseveranstalter übermittelt, ausschließlich um die gewünschten Anpassungen meiner Leistung zu organisieren.", aviso: "Datenschutzhinweis",
    campos: { nombres: "Namen der Reisenden", pasaporte: "Reisepässe", documento: "Ausweisdokument", fechas: "Daten", vuelos: "Flüge", dieta: "Besondere Ernährung", necesidades: "Besondere Bedürfnisse", habitaciones: "Zimmer", regimen: "Verpflegung", recogida: "Abholort", contacto: "Kontakt des Reisenden" },
    ayuda: { pasaporte: "Name wie im Reisepass, Nummer, Staatsangehörigkeit und Ablaufdatum jedes Reisenden.", documento: "Art und Nummer des Ausweises jedes Reisenden.", vuelos: "Fluggesellschaft, Flugnummer, Datum und Uhrzeit von Ankunft und Abflug.", dieta: "Allergien oder besondere Ernährung. Falls nicht, schreibe „Keine“.", necesidades: "Eingeschränkte Mobilität oder andere Bedürfnisse. Falls nicht, schreibe „Keine“.", habitaciones: "Wie viele Zimmer und welche Art (Doppel, zwei Betten, Einzel).", regimen: "Welche Verpflegung du bevorzugst, falls die Reise sie anbietet.", contacto: "Telefon oder E-Mail, unter der du während der Reise erreichbar bist." },
    viajero: (n) => `Reisende/r ${n}`, porViajero: { nombre: "Vollständiger Name wie im Dokument", numero: "Dokumentnummer", nacionalidad: "Staatsangehörigkeit", vence: "Gültig bis" },
    obligatorios: "Alle Felder sind Pflichtfelder.",
  },
};

// REQ-11732
export const datosCopy = (lang: CartLang): DatosCopy => COPY[lang];

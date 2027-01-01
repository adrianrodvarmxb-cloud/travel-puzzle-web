/**
 * REQ-11807, REQ-11808 · «Mila arma mi viaje» (Adri, 22-12-2026, opción A: dos botones en la ficha, revisada contra
 * `docs/guia-ux-ui-referentes.md`). Reusa la ventana de REQ-11767 con otro texto y otro contexto. Puro: bandera, contexto y
 * textos en 6 idiomas. Solo promete el plan por día, que en zoefel-mila vive tras PLAN_VIAJE_ON (REQ-192).
 */
import { fichaUnicaMode, isPreviewHost } from "@/ficha/lib/flags";
import type { FichaLang } from "@/ficha/lib/model";
import { MILA_CHAT_COPY, milaChatOn, type MilaChatCopy } from "./mila-chat";

/** `MILA_ARMA_ON` (dentro de FLAGS), y solo si la ventana de Mila también está encendida. */
// REQ-11807
export function milaArmaOn(env: Record<string, string | undefined>, host: string | null | undefined): boolean {
  const m = fichaUnicaMode(env.MILA_ARMA_ON);
  return milaChatOn(env, host) && (m === "true" || (m === "preview" && isPreviewHost(host)));
}

/** zoefel-mila (REQ-194) reconoce este inicio para proponer un plan en vez de resolver una duda de compra. No cambiarlo solo aquí. */
export const MODO_ARMAR = "ARMAR VIAJE";

export interface MilaArma {
  slug?: string; titulo: string; fecha?: string | null; personas?: { adultos: number; ninos: number } | null;
  /** Ya reservó: Mila arma los demás días, no vuelve a ofrecer lo mismo. */
  reservado?: boolean;
}

// REQ-11807 REQ-11808
export function milaArmaContexto(a: MilaArma): string {
  const titulo = a.titulo.slice(0, 160), p = a.personas;
  return [`${MODO_ARMAR}: ${a.reservado ? `ya reservó y pagó «${titulo}» y quiere armar el resto de su viaje` : `está viendo la ficha de «${titulo}» y quiere armar su viaje con esa experiencia; no ha comprado nada`}`,
    a.slug && `slug «${a.slug}» (su ficha completa sale con ver_viaje)`, a.fecha && `fecha ${a.fecha}`,
    p && `${p.adultos} adultos, ${p.ninos} niños`].filter(Boolean).join("; ").slice(0, 600);
}

/** REQ-11823: la ventana es la de la compra; `back` y `slow` cambian porque aquí nadie está comprando todavía. */
type Textos = Pick<MilaChatCopy, "title" | "text" | "cta" | "hello" | "asks" | "placeholder" | "close" | "back" | "slow">;
const FICHA: Record<FichaLang, Textos> = {
  es: { title: "Mila arma mi viaje", cta: "Mila arma mi viaje", text: "Asistente con IA: te propone un plan día por día con esta experiencia.", hello: "Hola. Armemos tu viaje con esta experiencia. ¿Qué más te gustaría ver y cuántos días tienes?", asks: ["Arma mi viaje con esto", "¿Qué más hay cerca?", "¿Qué incluye?"], placeholder: "Cuéntame tu viaje", close: "Cerrar y volver a la experiencia", back: "Volver a la experiencia", slow: "Estoy buscando qué combina con tu viaje; tarda unos segundos más. Puedes seguir viendo la página mientras tanto." },
  en: { title: "Mila plans my trip", cta: "Mila plans my trip", text: "AI assistant: she suggests a day-by-day plan around this experience.", hello: "Hi. Let's plan your trip around this experience. What else would you like to see, and how many days do you have?", asks: ["Plan my trip with this", "What else is nearby?", "What's included?"], placeholder: "Tell me about your trip", close: "Close and return to the experience", back: "Back to the experience", slow: "I'm looking for what fits your trip; a few more seconds. You can keep browsing in the meantime." },
  pt: { title: "A Mila monta minha viagem", cta: "A Mila monta minha viagem", text: "Assistente com IA: propõe um roteiro dia a dia com esta experiência.", hello: "Olá. Vamos montar sua viagem com esta experiência. O que mais você gostaria de ver e quantos dias tem?", asks: ["Monte minha viagem com isto", "O que mais há por perto?", "O que inclui?"], placeholder: "Conte sobre sua viagem", close: "Fechar e voltar à experiência", back: "Voltar à experiência", slow: "Estou buscando o que combina com sua viagem; mais alguns segundos. Você pode continuar vendo a página enquanto isso." },
  fr: { title: "Mila organise mon voyage", cta: "Mila organise mon voyage", text: "Assistante IA : elle propose un programme jour par jour avec cette expérience.", hello: "Bonjour. Organisons votre voyage autour de cette expérience. Que souhaitez-vous voir d'autre et de combien de jours disposez-vous ?", asks: ["Organise mon voyage avec ça", "Qu'y a-t-il d'autre à proximité ?", "Qu'est-ce qui est inclus ?"], placeholder: "Parlez-moi de votre voyage", close: "Fermer et revenir à l'expérience", back: "Revenir à l'expérience", slow: "Je cherche ce qui convient à votre voyage ; encore quelques secondes. Vous pouvez continuer à parcourir la page." },
  de: { title: "Mila plant meine Reise", cta: "Mila plant meine Reise", text: "KI-Assistentin: Sie schlägt einen Tagesplan rund um dieses Erlebnis vor.", hello: "Hallo. Planen wir Ihre Reise rund um dieses Erlebnis. Was möchten Sie noch sehen und wie viele Tage haben Sie?", asks: ["Plane meine Reise damit", "Was gibt es noch in der Nähe?", "Was ist inbegriffen?"], placeholder: "Erzählen Sie von Ihrer Reise", close: "Schließen und zurück zum Erlebnis", back: "Zurück zum Erlebnis", slow: "Ich suche, was zu Ihrer Reise passt; noch ein paar Sekunden. Sie können die Seite inzwischen weiter ansehen." },
  it: { title: "Mila organizza il mio viaggio", cta: "Mila organizza il mio viaggio", text: "Assistente con IA: ti propone un programma giorno per giorno con questa esperienza.", hello: "Ciao. Organizziamo il tuo viaggio con questa esperienza. Cos'altro vorresti vedere e quanti giorni hai?", asks: ["Organizza il mio viaggio con questo", "Cos'altro c'è nei dintorni?", "Cosa è incluso?"], placeholder: "Raccontami il tuo viaggio", close: "Chiudi e torna all'esperienza", back: "Torna all'esperienza", slow: "Sto cercando cosa si abbina al tuo viaggio; ancora qualche secondo. Intanto puoi continuare a guardare la pagina." },
};
const GRACIAS: Record<FichaLang, Textos> = {
  es: { title: "¿Armamos el resto de tu viaje?", cta: "Armarlo con Mila", text: "Mila, asistente con IA, te propone qué hacer los demás días.", hello: "Hola. Ya tienes esta reserva. ¿Qué días te quedan libres y qué te gustaría ver?", asks: ["¿Qué hago los demás días?", "¿Qué más hay cerca?"], placeholder: "Cuéntame tu viaje", close: "Cerrar", back: "Cerrar", slow: "Estoy buscando qué combina con tu viaje; tarda unos segundos más. Puedes seguir viendo la página mientras tanto." },
  en: { title: "Shall we plan the rest of your trip?", cta: "Plan it with Mila", text: "Mila, an AI assistant, suggests what to do on the other days.", hello: "Hi. This booking is set. Which days are still free and what would you like to see?", asks: ["What can I do on the other days?", "What else is nearby?"], placeholder: "Tell me about your trip", close: "Close", back: "Close", slow: "I'm looking for what fits your trip; a few more seconds. You can keep browsing in the meantime." },
  pt: { title: "Montamos o resto da sua viagem?", cta: "Montar com a Mila", text: "A Mila, assistente com IA, sugere o que fazer nos outros dias.", hello: "Olá. Esta reserva já está feita. Quais dias você tem livres e o que gostaria de ver?", asks: ["O que faço nos outros dias?", "O que mais há por perto?"], placeholder: "Conte sobre sua viagem", close: "Fechar", back: "Fechar", slow: "Estou buscando o que combina com sua viagem; mais alguns segundos. Você pode continuar vendo a página enquanto isso." },
  fr: { title: "On organise le reste de votre voyage ?", cta: "L'organiser avec Mila", text: "Mila, assistante IA, vous propose quoi faire les autres jours.", hello: "Bonjour. Cette réservation est faite. Quels jours vous restent libres et que souhaitez-vous voir ?", asks: ["Que faire les autres jours ?", "Qu'y a-t-il d'autre à proximité ?"], placeholder: "Parlez-moi de votre voyage", close: "Fermer", back: "Fermer", slow: "Je cherche ce qui convient à votre voyage ; encore quelques secondes. Vous pouvez continuer à parcourir la page." },
  de: { title: "Planen wir den Rest Ihrer Reise?", cta: "Mit Mila planen", text: "Mila, eine KI-Assistentin, schlägt vor, was Sie an den anderen Tagen tun können.", hello: "Hallo. Diese Buchung steht. Welche Tage sind noch frei und was möchten Sie sehen?", asks: ["Was mache ich an den anderen Tagen?", "Was gibt es noch in der Nähe?"], placeholder: "Erzählen Sie von Ihrer Reise", close: "Schließen", back: "Schließen", slow: "Ich suche, was zu Ihrer Reise passt; noch ein paar Sekunden. Sie können die Seite inzwischen weiter ansehen." },
  it: { title: "Organizziamo il resto del tuo viaggio?", cta: "Organizzalo con Mila", text: "Mila, assistente con IA, ti propone cosa fare negli altri giorni.", hello: "Ciao. Questa prenotazione è fatta. Quali giorni hai liberi e cosa vorresti vedere?", asks: ["Cosa faccio negli altri giorni?", "Cos'altro c'è nei dintorni?"], placeholder: "Raccontami il tuo viaggio", close: "Chiudi", back: "Chiudi", slow: "Sto cercando cosa si abbina al tuo viaggio; ancora qualche secondo. Intanto puoi continuare a guardare la pagina." },
};
const con = (t: Record<FichaLang, Textos>, lang: FichaLang): MilaChatCopy => ({ ...(MILA_CHAT_COPY[lang] ?? MILA_CHAT_COPY.es), ...(t[lang] ?? t.es) });
// REQ-11807
export const milaArmaCopy = (lang: FichaLang): MilaChatCopy => con(FICHA, lang);
// REQ-11808
export const milaGraciasCopy = (lang: FichaLang): MilaChatCopy => con(GRACIAS, lang);

/** REQ-12512 · Lo que recibe la ventana de Mila cuando se abre fuera de la compra. Puro: contexto y textos en 6 idiomas. */
import type { FichaLang } from "@/ficha/lib/model";
import { MILA_CHAT_COPY, type MilaChatCopy } from "./mila-chat";

/** zoefel-mila reconoce este inicio (`MODO_NAVEGA`): ayuda a elegir y no asume una compra. No cambiarlo solo aquí. */
export const MODO_NAVEGA = "NAVEGA SITIO";

/** La ruta llega del navegador: solo letras, números, guiones y diagonales entran al contexto firmado. */
// REQ-12512
export function milaSitioContexto(ruta: string): string | null {
  if (!/^\/[a-z0-9\-/]{0,200}$/i.test(ruta)) return null;
  const slug = /^\/destinos\/[a-z0-9-]+\/[a-z0-9-]+\/([a-z0-9-]{1,160})$/i.exec(ruta)?.[1];
  return [`${MODO_NAVEGA}: está en la página ${ruta}`, slug && `slug «${slug}» (su ficha completa sale con ver_viaje)`].filter(Boolean).join("; ");
}

type Textos = Pick<MilaChatCopy, "hello" | "asks" | "close" | "back" | "slow">;
const SITIO: Record<FichaLang, Textos> = {
  es: { hello: "Hola. ¿Qué viaje o experiencia buscas?", asks: ["Ayúdame a elegir", "¿Qué hay en mi destino?", "¿Cómo reservo?"], close: "Cerrar y seguir viendo", back: "Seguir viendo", slow: "Estoy buscando en el catálogo; tarda unos segundos más. Puedes seguir viendo la página." },
  en: { hello: "Hi. What trip or experience are you looking for?", asks: ["Help me choose", "What's in my destination?", "How do I book?"], close: "Close and keep browsing", back: "Keep browsing", slow: "I'm searching the catalogue; a few more seconds. You can keep browsing." },
  pt: { hello: "Olá. Que viagem ou experiência você procura?", asks: ["Ajude-me a escolher", "O que há no meu destino?", "Como reservo?"], close: "Fechar e continuar vendo", back: "Continuar vendo", slow: "Estou procurando no catálogo; mais alguns segundos. Você pode continuar vendo a página." },
  fr: { hello: "Bonjour. Quel voyage ou quelle expérience cherchez-vous ?", asks: ["Aidez-moi à choisir", "Qu'y a-t-il à ma destination ?", "Comment réserver ?"], close: "Fermer et continuer", back: "Continuer la visite", slow: "Je cherche dans le catalogue ; encore quelques secondes. Vous pouvez continuer à parcourir la page." },
  de: { hello: "Hallo. Welche Reise oder welches Erlebnis suchen Sie?", asks: ["Hilf mir auswählen", "Was gibt es an meinem Ziel?", "Wie buche ich?"], close: "Schließen und weiter ansehen", back: "Weiter ansehen", slow: "Ich suche im Katalog; noch ein paar Sekunden. Sie können die Seite weiter ansehen." },
  it: { hello: "Ciao. Che viaggio o esperienza cerchi?", asks: ["Aiutami a scegliere", "Cosa c'è nella mia destinazione?", "Come prenoto?"], close: "Chiudi e continua a guardare", back: "Continua a guardare", slow: "Sto cercando nel catalogo; ancora qualche secondo. Puoi continuare a guardare la pagina." },
};
// REQ-12512
export const milaSitioCopy = (lang: FichaLang): MilaChatCopy => ({ ...(MILA_CHAT_COPY[lang] ?? MILA_CHAT_COPY.es), ...(SITIO[lang] ?? SITIO.es) });

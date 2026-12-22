/**
 * REQ-11767 · Plática con Mila dentro de la página de compra (Adri, 22-12-2026: «no creo que sea la mejor experiencia»: el botón
 * lo sacaba a WhatsApp). Puro: bandera, forma del mensaje, qué está comprando y textos en 6 idiomas. Mila contesta en
 * zoefel-mila (REQ-190, canal «web»); aquí nunca viajan nombre, correo, teléfono ni datos de tarjeta.
 */
import { z } from "zod";
import { fichaUnicaMode, isPreviewHost } from "@/ficha/lib/flags";
import type { FichaLang } from "@/ficha/lib/model";

/** `MILA_CHAT_WEB_ON` (dentro de FLAGS): "true" en producción; "preview" solo en versiones sin tráfico; lo demás, apagada. */
// REQ-11767
export function milaChatOn(env: Record<string, string | undefined>, host: string | null | undefined): boolean {
  const m = fichaUnicaMode(env.MILA_CHAT_WEB_ON);
  return m === "true" || (m === "preview" && isPreviewHost(host));
}

const personas = z.number().int().min(0).max(50);
/** Lo que se está comprando. Solo campos cerrados: entra a las instrucciones de Mila, así que no admite texto libre. */
export const milaCompraSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,160}$/),
  paso: z.enum(["date-time", "people", "details", "payment", "confirmation", "my-booking"]),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  opcion: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).nullable(),
  adultos: personas, ninos: personas, bebes: personas,
});
export type MilaCompra = z.infer<typeof milaCompraSchema>;

export const milaMensajeSchema = z.object({
  sesion: z.string().uuid(), messageId: z.string().uuid(), texto: z.string().trim().min(1).max(1000), compra: milaCompraSchema,
});
export type MilaMensaje = z.infer<typeof milaMensajeSchema>;

const PASO: Record<MilaCompra["paso"], string> = { "date-time": "fecha y horario", people: "personas", details: "sus datos", payment: "pago", confirmation: "confirmación", "my-booking": "mi reserva" };

// REQ-11767
export function milaContexto(c: MilaCompra): string {
  return [`viaje con slug «${c.slug}» (su ficha completa sale con ver_viaje)`, `va en el paso «${PASO[c.paso]}»`,
    c.fecha && `fecha elegida ${c.fecha}`, c.opcion && `opción ${c.opcion}`,
    `${c.adultos} adultos, ${c.ninos} niños, ${c.bebes} bebés`].filter(Boolean).join("; ");
}

export interface MilaChatCopy {
  title: string; text: string; cta: string; role: string; hello: string; asks: string[]; placeholder: string;
  send: string; close: string; typing: string; fail: string; whatsapp: string; notice: string; privacy: string;
}
// REQ-11767
export const MILA_CHAT_COPY: Record<FichaLang, MilaChatCopy> = {
  es: { title: "¿Dudas? Pregúntale a Mila aquí", text: "Asistente con IA. Te contesta en esta página, sin salir de tu compra.", cta: "Preguntarle a Mila", role: "Asistente con IA de Travel Puzzle", hello: "Hola, ya veo lo que elegiste. ¿Qué duda tienes?", asks: ["¿Qué incluye?", "¿Puedo cancelar?", "¿Qué llevo?"], placeholder: "Escribe tu duda", send: "Enviar", close: "Cerrar y seguir con la compra", typing: "Mila está escribiendo…", fail: "No pude contestarte. Inténtalo otra vez o sigue por WhatsApp.", whatsapp: "Prefiero seguir por WhatsApp", notice: "No escribas datos de tu tarjeta aquí.", privacy: "Privacidad" },
  en: { title: "Questions? Ask Mila here", text: "AI assistant. She answers on this page, without leaving your booking.", cta: "Ask Mila", role: "Travel Puzzle AI assistant", hello: "Hi, I can see what you picked. What would you like to know?", asks: ["What's included?", "Can I cancel?", "What should I bring?"], placeholder: "Type your question", send: "Send", close: "Close and continue booking", typing: "Mila is typing…", fail: "I couldn't answer. Try again or continue on WhatsApp.", whatsapp: "I'd rather use WhatsApp", notice: "Don't type your card details here.", privacy: "Privacy" },
  pt: { title: "Dúvidas? Pergunte à Mila aqui", text: "Assistente com IA. Responde nesta página, sem sair da sua compra.", cta: "Perguntar à Mila", role: "Assistente com IA da Travel Puzzle", hello: "Olá, já vi o que você escolheu. Qual é a sua dúvida?", asks: ["O que inclui?", "Posso cancelar?", "O que levar?"], placeholder: "Escreva sua dúvida", send: "Enviar", close: "Fechar e continuar a compra", typing: "A Mila está escrevendo…", fail: "Não consegui responder. Tente de novo ou continue pelo WhatsApp.", whatsapp: "Prefiro continuar pelo WhatsApp", notice: "Não escreva os dados do seu cartão aqui.", privacy: "Privacidade" },
  fr: { title: "Une question ? Demandez à Mila ici", text: "Assistante IA. Elle répond sur cette page, sans quitter votre réservation.", cta: "Demander à Mila", role: "Assistante IA de Travel Puzzle", hello: "Bonjour, je vois votre choix. Quelle est votre question ?", asks: ["Qu'est-ce qui est inclus ?", "Puis-je annuler ?", "Que dois-je apporter ?"], placeholder: "Écrivez votre question", send: "Envoyer", close: "Fermer et continuer la réservation", typing: "Mila écrit…", fail: "Je n'ai pas pu répondre. Réessayez ou continuez sur WhatsApp.", whatsapp: "Je préfère continuer sur WhatsApp", notice: "N'écrivez pas les données de votre carte ici.", privacy: "Confidentialité" },
  de: { title: "Fragen? Fragen Sie Mila hier", text: "KI-Assistentin. Sie antwortet auf dieser Seite, ohne dass Sie die Buchung verlassen.", cta: "Mila fragen", role: "KI-Assistentin von Travel Puzzle", hello: "Hallo, ich sehe Ihre Auswahl. Was möchten Sie wissen?", asks: ["Was ist inbegriffen?", "Kann ich stornieren?", "Was soll ich mitbringen?"], placeholder: "Ihre Frage", send: "Senden", close: "Schließen und weiter buchen", typing: "Mila schreibt…", fail: "Ich konnte nicht antworten. Versuchen Sie es erneut oder schreiben Sie per WhatsApp.", whatsapp: "Lieber per WhatsApp", notice: "Geben Sie hier keine Kartendaten ein.", privacy: "Datenschutz" },
  it: { title: "Dubbi? Chiedi a Mila qui", text: "Assistente con IA. Ti risponde in questa pagina, senza uscire dall'acquisto.", cta: "Chiedi a Mila", role: "Assistente con IA di Travel Puzzle", hello: "Ciao, vedo cosa hai scelto. Che dubbio hai?", asks: ["Cosa è incluso?", "Posso cancellare?", "Cosa devo portare?"], placeholder: "Scrivi il tuo dubbio", send: "Invia", close: "Chiudi e continua l'acquisto", typing: "Mila sta scrivendo…", fail: "Non sono riuscita a rispondere. Riprova o continua su WhatsApp.", whatsapp: "Preferisco continuare su WhatsApp", notice: "Non scrivere qui i dati della tua carta.", privacy: "Privacy" },
};

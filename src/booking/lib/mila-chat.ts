/**
 * REQ-11767 · Plática con Mila dentro de la página de compra (Adri, 22-12-2026: «no creo que sea la mejor experiencia»: el botón
 * lo sacaba a WhatsApp). Puro: bandera, forma del mensaje, qué está comprando y textos en 6 idiomas. Mila contesta en
 * zoefel-mila (REQ-190, canal «web»); aquí nunca viajan nombre, correo, teléfono ni datos de tarjeta.
 */
import { horaSalida } from "@/tangol/lib/hora"; // REQ-12392
import { z } from "zod";
import { cancellationSummary } from "@/ficha/lib/cancellation";
import { fichaUnicaMode, isPreviewHost } from "@/ficha/lib/flags";
import type { FichaLang } from "@/ficha/lib/model";
import type { FlowStep } from "@/booking/lib/flow";
import { transferFromDescription } from "@/tangol/lib/option-transfer";

/** `MILA_CHAT_WEB_ON` (dentro de FLAGS): "true" en producción; "preview" solo en versiones sin tráfico; lo demás, apagada. */
// REQ-11767
export function milaChatOn(env: Record<string, string | undefined>, host: string | null | undefined): boolean {
  const m = fichaUnicaMode(env.MILA_CHAT_WEB_ON);
  return m === "true" || (m === "preview" && isPreviewHost(host));
}

/** Mensaje del navegador. `contexto` lo escribió la página en el servidor y viaja firmado: nadie lo cambia desde el navegador. */
export const milaMensajeSchema = z.object({
  sesion: z.string().uuid(), messageId: z.string().uuid(), texto: z.string().trim().min(1).max(1000),
  contexto: z.string().min(1).max(600), firma: z.string().regex(/^[0-9a-f]{64}$/),
});
export type MilaMensaje = z.infer<typeof milaMensajeSchema>;

/** Lo que se está comprando, como lo ve la persona en la página. */
export interface MilaCompra {
  slug: string; paso: FlowStep; fecha: string | null; opcion: { name: string; startTime: string | null; hoursCancelation: number | null } | null;
  total: string | null; personas: { adults: number; children: number; infants: number } | null;
}

const PASO: Record<FlowStep, string> = { "date-time": "fecha y horario", people: "personas", details: "sus datos", payment: "pago", confirmation: "confirmación", "my-booking": "mi reserva", advisor: "fecha y horario" };

// REQ-11767: la opción va con su nombre: sin él, Mila dijo que incluía traslados a quien eligió «Sin Traslados».
export function milaContexto(c: MilaCompra): string {
  const o = c.opcion, p = c.personas, traslado = o && transferFromDescription(o.name);
  return [`viaje con slug «${c.slug}» (su ficha completa sale con ver_viaje)`, `va en el paso «${PASO[c.paso]}»`, o && `opción elegida «${o.name.slice(0, 120)}»`, horaSalida(o?.startTime) && `salida ${o!.startTime}`,
    traslado === false && "esta opción NO incluye traslados aunque la ficha los mencione: no la recogen en su hotel, llega por su cuenta", traslado && "esta opción incluye traslados",
    cancellationSummary(o?.hoursCancelation ?? null, "es")?.replace(/\.$/, "") /* la misma frase que ve la persona */,
    c.fecha && `fecha elegida ${c.fecha}`, p && `${p.adults} adultos, ${p.children} niños, ${p.infants} bebés`, c.total && `total ${c.total}`].filter(Boolean).join("; ").slice(0, 600);
}

/** Una respuesta en partes: texto tal cual, o los puntos de una lista («- », «• » o «* » al inicio del renglón). */
// REQ-11823 (UX-48)
export function partesDeRespuesta(t: string): (string | string[])[] {
  const partes: (string | string[])[] = [];
  for (const linea of t.split("\n")) {
    const punto = /^\s*[-•*]\s+(.+)/.exec(linea)?.[1], ultima = partes.at(-1);
    if (punto) { if (Array.isArray(ultima)) ultima.push(punto); else partes.push([punto]); }
    else if (typeof ultima === "string") partes[partes.length - 1] = `${ultima}\n${linea}`;
    else partes.push(linea);
  }
  return partes.map((x) => (typeof x === "string" ? x.trim() : x)).filter((x) => x.length);
}

export interface MilaChatCopy {
  title: string; text: string; cta: string; role: string; hello: string; asks: string[]; placeholder: string;
  send: string; close: string; typing: string; slow: string; fail: string; whatsapp: string; notice: string; privacy: string; back: string;
}
// REQ-11767
export const MILA_CHAT_COPY: Record<FichaLang, MilaChatCopy> = {
  es: { title: "¿Dudas? Pregúntale a Mila aquí", text: "Asistente con IA. Te contesta en esta página, sin salir de tu compra.", cta: "Preguntarle a Mila", role: "Asistente con IA de Travel Puzzle", hello: "Hola, ya veo lo que elegiste. ¿Qué duda tienes?", asks: ["¿Qué incluye?", "¿Puedo cancelar?", "¿Qué llevo?"], placeholder: "Escribe tu duda", send: "Enviar", close: "Cerrar y seguir con la compra", typing: "Mila está revisando tu viaje…", slow: "Estoy revisando la ficha; tarda unos segundos más. Puedes seguir con tu compra mientras tanto.", fail: "No pude contestarte. Inténtalo otra vez o sigue por WhatsApp.", whatsapp: "Seguir por WhatsApp", notice: "No escribas datos de tu tarjeta aquí.", privacy: "Privacidad", back: "Seguir con mi compra" },
  en: { title: "Questions? Ask Mila here", text: "AI assistant. She answers on this page, without leaving your booking.", cta: "Ask Mila", role: "Travel Puzzle AI assistant", hello: "Hi, I can see what you picked. What would you like to know?", asks: ["What's included?", "Can I cancel?", "What should I bring?"], placeholder: "Type your question", send: "Send", close: "Close and continue booking", typing: "Mila is checking your trip…", slow: "I'm checking the tour details; a few more seconds. You can keep booking in the meantime.", fail: "I couldn't answer. Try again or continue on WhatsApp.", whatsapp: "Continue on WhatsApp", notice: "Don't type your card details here.", privacy: "Privacy", back: "Back to my booking" },
  pt: { title: "Dúvidas? Pergunte à Mila aqui", text: "Assistente com IA. Responde nesta página, sem sair da sua compra.", cta: "Perguntar à Mila", role: "Assistente com IA da Travel Puzzle", hello: "Olá, já vi o que você escolheu. Qual é a sua dúvida?", asks: ["O que inclui?", "Posso cancelar?", "O que levar?"], placeholder: "Escreva sua dúvida", send: "Enviar", close: "Fechar e continuar a compra", typing: "A Mila está consultando sua viagem…", slow: "Estou consultando a ficha do passeio; mais alguns segundos. Você pode continuar a compra enquanto isso.", fail: "Não consegui responder. Tente de novo ou continue pelo WhatsApp.", whatsapp: "Continuar pelo WhatsApp", notice: "Não escreva os dados do seu cartão aqui.", privacy: "Privacidade", back: "Voltar à compra" },
  fr: { title: "Une question ? Demandez à Mila ici", text: "Assistante IA. Elle répond sur cette page, sans quitter votre réservation.", cta: "Demander à Mila", role: "Assistante IA de Travel Puzzle", hello: "Bonjour, je vois votre choix. Quelle est votre question ?", asks: ["Qu'est-ce qui est inclus ?", "Puis-je annuler ?", "Que dois-je apporter ?"], placeholder: "Écrivez votre question", send: "Envoyer", close: "Fermer et continuer la réservation", typing: "Mila consulte votre voyage…", slow: "Je consulte la fiche de l'activité ; encore quelques secondes. Vous pouvez continuer votre réservation.", fail: "Je n'ai pas pu répondre. Réessayez ou continuez sur WhatsApp.", whatsapp: "Continuer sur WhatsApp", notice: "N'écrivez pas les données de votre carte ici.", privacy: "Confidentialité", back: "Revenir à ma réservation" },
  de: { title: "Fragen? Fragen Sie Mila hier", text: "KI-Assistentin. Sie antwortet auf dieser Seite, ohne dass Sie die Buchung verlassen.", cta: "Mila fragen", role: "KI-Assistentin von Travel Puzzle", hello: "Hallo, ich sehe Ihre Auswahl. Was möchten Sie wissen?", asks: ["Was ist inbegriffen?", "Kann ich stornieren?", "Was soll ich mitbringen?"], placeholder: "Ihre Frage", send: "Senden", close: "Schließen und weiter buchen", typing: "Mila prüft Ihre Reise…", slow: "Ich prüfe die Tourdetails; noch ein paar Sekunden. Sie können inzwischen weiter buchen.", fail: "Ich konnte nicht antworten. Versuchen Sie es erneut oder schreiben Sie per WhatsApp.", whatsapp: "Per WhatsApp weiter", notice: "Geben Sie hier keine Kartendaten ein.", privacy: "Datenschutz", back: "Zurück zur Buchung" },
  it: { title: "Dubbi? Chiedi a Mila qui", text: "Assistente con IA. Ti risponde in questa pagina, senza uscire dall'acquisto.", cta: "Chiedi a Mila", role: "Assistente con IA di Travel Puzzle", hello: "Ciao, vedo cosa hai scelto. Che dubbio hai?", asks: ["Cosa è incluso?", "Posso cancellare?", "Cosa devo portare?"], placeholder: "Scrivi il tuo dubbio", send: "Invia", close: "Chiudi e continua l'acquisto", typing: "Mila sta controllando il tuo viaggio…", slow: "Sto controllando la scheda del tour; ancora qualche secondo. Intanto puoi continuare l'acquisto.", fail: "Non sono riuscita a rispondere. Riprova o continua su WhatsApp.", whatsapp: "Continua su WhatsApp", notice: "Non scrivere qui i dati della tua carta.", privacy: "Privacy", back: "Torna all'acquisto" },
};

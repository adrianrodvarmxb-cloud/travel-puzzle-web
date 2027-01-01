// REQ-12446: reglas y textos de «¿Fuiste a tu tour?». Puro: sin I/O.
import { salidaFin } from "@/agente/lib/conversacion";
import type { ReservaLang } from "./reserva-extras";

export const MOTIVOS = ["tarde", "no_encontre", "planes", "guia", "otro"] as const;
export type Motivo = (typeof MOTIVOS)[number];
export interface Respuesta { asistio: boolean; motivo: Motivo | null; nota: string | null }

const DIAS = 14 * 24 * 3_600_000;

export function puedeResponder(b: { status: string; eventUtcDate: string | null }, duration: string | null | undefined, ahora: Date): boolean {
  const t = salidaFin(b.eventUtcDate, duration);
  if (b.status !== "active" || !t) return false;
  const desde = ahora.getTime() - t.fin.getTime();
  return desde >= 0 && desde <= DIAS;
}

export function validarAsistencia(v: unknown): Respuesta | null {
  const o = (v ?? {}) as Record<string, unknown>;
  if (typeof o.asistio !== "boolean") return null;
  if (o.asistio) return { asistio: true, motivo: null, nota: null };
  if (!MOTIVOS.includes(o.motivo as Motivo)) return null;
  const nota = typeof o.nota === "string" ? o.nota.trim().slice(0, 500) : "";
  return { asistio: false, motivo: o.motivo as Motivo, nota: nota || null };
}

export function avisoNoFue(ref: string, motivo: Motivo, nota: string | null, c: { noFue: number; total: number }) {
  return {
    asunto: `No llegó al tour: ${ref}`,
    texto: `El viajero de la reserva ${ref} dice que NO fue a su tour.\nMotivo: ${ASISTENCIA_COPY.es.motivos[motivo]}${nota ? `\nNota: ${nota}` : ""}\nVan ${c.noFue} de ${c.total} respuestas con «no fui». Mila ya le escribió para ofrecerle otra fecha.`,
  };
}

export interface AsistenciaCopy {
  pregunta: string; si: string; no: string; porque: string; nota: string; enviar: string;
  graciasSi: string; graciasNo: string; wa: string; error: string;
  motivos: Record<Motivo, string>;
  asunto: string; cuerpo: (nombre: string) => string;
}

export const ASISTENCIA_COPY: Record<ReservaLang, AsistenciaCopy> = {
  es: { pregunta: "¿Fuiste a tu tour?", si: "Sí, fui", no: "No fui", porque: "¿Qué pasó?", nota: "Cuéntanos más (opcional)", enviar: "Enviar", graciasSi: "Gracias. Nos da gusto que hayas ido.", graciasNo: "Gracias por avisarnos. Si quieres otra fecha, te ayudamos.", wa: "Escríbele a Mila por WhatsApp", error: "No pudimos guardar tu respuesta. Intenta de nuevo.",
    motivos: { tarde: "Llegué tarde", no_encontre: "No encontré el punto de encuentro", planes: "Cambié de planes", guia: "El guía no llegó", otro: "Otro motivo" },
    asunto: "¿Buscamos otra fecha para tu tour?", cuerpo: (n) => `Hola, ${n}:\n\nNos contaste que no pudiste ir a tu tour. Si quieres, buscamos otra fecha: solo contesta este correo.` },
  en: { pregunta: "Did you make it to your tour?", si: "Yes, I went", no: "I didn't go", porque: "What happened?", nota: "Tell us more (optional)", enviar: "Send", graciasSi: "Thank you. We're glad you went.", graciasNo: "Thanks for telling us. If you'd like another date, we can help.", wa: "Message Mila on WhatsApp", error: "We couldn't save your answer. Please try again.",
    motivos: { tarde: "I was late", no_encontre: "I couldn't find the meeting point", planes: "My plans changed", guia: "The guide didn't show up", otro: "Something else" },
    asunto: "Shall we find another date for your tour?", cuerpo: (n) => `Hi ${n},\n\nYou told us you couldn't make it to your tour. If you like, we can find another date: just reply to this email.` },
  pt: { pregunta: "Você foi ao seu tour?", si: "Sim, fui", no: "Não fui", porque: "O que aconteceu?", nota: "Conte mais (opcional)", enviar: "Enviar", graciasSi: "Obrigado. Que bom que você foi.", graciasNo: "Obrigado por avisar. Se quiser outra data, ajudamos você.", wa: "Fale com a Mila no WhatsApp", error: "Não conseguimos salvar sua resposta. Tente de novo.",
    motivos: { tarde: "Cheguei tarde", no_encontre: "Não encontrei o ponto de encontro", planes: "Mudei de planos", guia: "O guia não apareceu", otro: "Outro motivo" },
    asunto: "Vamos procurar outra data para o seu tour?", cuerpo: (n) => `Olá, ${n}:\n\nVocê contou que não conseguiu ir ao tour. Se quiser, procuramos outra data: é só responder este e-mail.` },
  fr: { pregunta: "Avez-vous participé à votre visite ?", si: "Oui, j'y étais", no: "Je n'y suis pas allé(e)", porque: "Que s'est-il passé ?", nota: "Dites-nous en plus (facultatif)", enviar: "Envoyer", graciasSi: "Merci. Ravis que vous y soyez allé(e).", graciasNo: "Merci de nous avoir prévenus. Si vous voulez une autre date, nous pouvons vous aider.", wa: "Écrire à Mila sur WhatsApp", error: "Impossible d'enregistrer votre réponse. Réessayez.",
    motivos: { tarde: "Je suis arrivé(e) en retard", no_encontre: "Je n'ai pas trouvé le point de rendez-vous", planes: "Mes plans ont changé", guia: "Le guide n'est pas venu", otro: "Autre raison" },
    asunto: "On cherche une autre date pour votre visite ?", cuerpo: (n) => `Bonjour ${n},\n\nVous nous avez dit ne pas avoir pu participer à la visite. Si vous le souhaitez, nous cherchons une autre date : répondez simplement à cet e-mail.` },
  it: { pregunta: "Hai partecipato al tour?", si: "Sì, ci sono andato", no: "Non ci sono andato", porque: "Cosa è successo?", nota: "Raccontaci di più (facoltativo)", enviar: "Invia", graciasSi: "Grazie. Siamo contenti che tu ci sia andato.", graciasNo: "Grazie per avercelo detto. Se vuoi un'altra data, ti aiutiamo.", wa: "Scrivi a Mila su WhatsApp", error: "Non siamo riusciti a salvare la risposta. Riprova.",
    motivos: { tarde: "Sono arrivato in ritardo", no_encontre: "Non ho trovato il punto d'incontro", planes: "Ho cambiato programma", guia: "La guida non si è presentata", otro: "Altro motivo" },
    asunto: "Cerchiamo un'altra data per il tuo tour?", cuerpo: (n) => `Ciao ${n},\n\nci hai detto che non sei riuscito a partecipare al tour. Se vuoi, cerchiamo un'altra data: basta rispondere a questa email.` },
  de: { pregunta: "Warst du bei deiner Tour?", si: "Ja, ich war da", no: "Ich war nicht da", porque: "Was ist passiert?", nota: "Erzähl uns mehr (optional)", enviar: "Senden", graciasSi: "Danke. Schön, dass du dabei warst.", graciasNo: "Danke für die Nachricht. Wenn du einen anderen Termin möchtest, helfen wir dir.", wa: "Mila auf WhatsApp schreiben", error: "Deine Antwort konnte nicht gespeichert werden. Bitte versuche es erneut.",
    motivos: { tarde: "Ich war zu spät", no_encontre: "Ich habe den Treffpunkt nicht gefunden", planes: "Meine Pläne haben sich geändert", guia: "Der Guide ist nicht erschienen", otro: "Anderer Grund" },
    asunto: "Sollen wir einen neuen Termin für deine Tour suchen?", cuerpo: (n) => `Hallo ${n},\n\ndu hast uns gesagt, dass du nicht zur Tour kommen konntest. Wenn du möchtest, suchen wir einen neuen Termin: Antworte einfach auf diese E-Mail.` },
};

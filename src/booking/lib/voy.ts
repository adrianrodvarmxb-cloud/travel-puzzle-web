// REQ-12447: reglas y textos de «¿Vas a ir?». Puro: sin I/O.
import { salidaFin } from "@/agente/lib/conversacion";
import type { ReservaLang } from "./reserva-extras";

export const AVISOS = ["si", "tarde", "no_encuentro"] as const;
export type Aviso = (typeof AVISOS)[number];

const H = 3_600_000;

export function puedeConfirmar(b: { status: string; eventUtcDate: string | null }, duration: string | null | undefined, ahora: Date): boolean {
  const t = salidaFin(b.eventUtcDate, duration);
  const now = ahora.getTime();
  return b.status === "active" && !!t && now >= t.salida.getTime() - 48 * H && now <= t.fin.getTime();
}

/** Lo que lee el guía: en inglés, que es el idioma común con guías de cualquier país. */
export const MENSAJE_GUIA: Record<Exclude<Aviso, "si">, string> = {
  tarde: "Hi, I'm running a few minutes late. I'm on my way.",
  no_encuentro: "Hi, I can't find the meeting point. Could you help me?",
};

export interface VoyCopy { pregunta: string; si: string; tarde: string; noEncuentro: string; graciasSi: string; avisado: string; wa: string; error: string }

export const VOY_COPY: Record<ReservaLang, VoyCopy> = {
  es: { pregunta: "¿Vas a ir a tu tour?", si: "Sí, voy", tarde: "Voy tarde", noEncuentro: "No encuentro el punto", graciasSi: "Gracias por confirmar. ¡Que lo disfrutes!", avisado: "Ya le avisamos a tu guía. Su respuesta te llega por WhatsApp o correo.", wa: "Escríbele a Mila por WhatsApp", error: "No pudimos avisar. Escríbele a Mila por WhatsApp." },
  en: { pregunta: "Are you coming to your tour?", si: "Yes, I'm coming", tarde: "I'm running late", noEncuentro: "I can't find the meeting point", graciasSi: "Thanks for confirming. Enjoy!", avisado: "We've told your guide. The reply will reach you by WhatsApp or email.", wa: "Message Mila on WhatsApp", error: "We couldn't send it. Please message Mila on WhatsApp." },
  pt: { pregunta: "Você vai ao seu tour?", si: "Sim, vou", tarde: "Vou me atrasar", noEncuentro: "Não encontro o ponto", graciasSi: "Obrigado por confirmar. Aproveite!", avisado: "Já avisamos o seu guia. A resposta chega por WhatsApp ou e-mail.", wa: "Fale com a Mila no WhatsApp", error: "Não conseguimos avisar. Fale com a Mila no WhatsApp." },
  fr: { pregunta: "Venez-vous à votre visite ?", si: "Oui, je viens", tarde: "Je serai en retard", noEncuentro: "Je ne trouve pas le point de rendez-vous", graciasSi: "Merci d'avoir confirmé. Bonne visite !", avisado: "Nous avons prévenu votre guide. Sa réponse vous arrivera par WhatsApp ou e-mail.", wa: "Écrire à Mila sur WhatsApp", error: "Envoi impossible. Écrivez à Mila sur WhatsApp." },
  it: { pregunta: "Vieni al tuo tour?", si: "Sì, vengo", tarde: "Sono in ritardo", noEncuentro: "Non trovo il punto d'incontro", graciasSi: "Grazie per la conferma. Buon tour!", avisado: "Abbiamo avvisato la tua guida. La risposta ti arriva su WhatsApp o per email.", wa: "Scrivi a Mila su WhatsApp", error: "Non siamo riusciti ad avvisare. Scrivi a Mila su WhatsApp." },
  de: { pregunta: "Kommst du zu deiner Tour?", si: "Ja, ich komme", tarde: "Ich bin spät dran", noEncuentro: "Ich finde den Treffpunkt nicht", graciasSi: "Danke für die Bestätigung. Viel Spaß!", avisado: "Wir haben deinem Guide Bescheid gegeben. Die Antwort kommt per WhatsApp oder E-Mail.", wa: "Mila auf WhatsApp schreiben", error: "Senden fehlgeschlagen. Schreib Mila auf WhatsApp." },
};

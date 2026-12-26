import { scrubName } from "./provider-text";
/**
 * REQ-11573 · Títulos sin «gratuito» (Adri, tarjeta del 18-12-2026: «Cambiar a "Free tour"»; permiso escrito de
 * FREETOUR, Elías, 18-12-2026 09:47 UTC: «intentamos siempre evitar la palabra gratis/gratuito… "Free Tour por Bilbao
 * Casco Antiguo"… lo pueden acomodar sin problema»). Solo al pintar en el sitio y en Google: la base del sync, la
 * reserva y el correo de confirmación conservan el título real de la API (REQ-11250, cumplimiento C4). Pura.
 */

/** «Visita guiada gratuita», «recorrido a pie gratuito», «Visite guidée gratuite», «kostenlose Führung»… → «free tour». */
const FREE: RegExp[] = [
  // es / pt / it
  /\b(?:visita|recorrido|tour|paseo|caminata|passeio|passeggiata)(?:\s+(?:guiad[oa]|guidata))?(\s+(?:a pie|a pé|a piedi))?\s+(?:gratuit[oa]s?|gratis)(\s+(?:a pie|a pé|a piedi))?(?![\p{L}])/giu,
  // fr
  /\b(?:visite|balade|promenade|tour)(?:\s+guidée)?(\s+à pied)?\s+gratuite?s?(\s+à pied)?(?![\p{L}])/giu,
  // de
  /\bkostenlose[nrs]?\s+(?:Stadt)?(?:führung|tour|rundgang|rundgänge|führungen)()()(?![\p{L}])/giu,
];
/** La palabra suelta que quede («recorrido medieval gratuito»). */
const LEFTOVER = /\s*(?<![\p{L}])(?:gratuit[oa]s?|gratuite?s?|gratis|kostenlose?[nrs]?)(?![\p{L}])/giu;

const MASCULINO_FR: Record<string, string> = { "privée": "privé", exclusive: "exclusif" };

// REQ-11573
export function tituloSinGratuito(title: string): string {
  if (!title || !/gratu|gratis|kostenlos/i.test(title)) return title;
  let out = title;
  for (const re of FREE) {
    out = out.replace(re, (m: string, a?: unknown, b?: unknown) => {
      const foot = [a, b].find((x): x is string => typeof x === "string")?.trim() ?? "";
      const base = /^\p{Lu}/u.test(m) ? "Free tour" : "free tour";
      return foot ? `${base} ${foot}` : base;
    });
  }
  // REQ-12247: «Free tour y auténtica» -> «Free tour auténtico».
  out = out
    .replace(/\b(free tour) (?:y|e|et) (aut[eé]ntic|autêntic|exclusiv|privad|privat)[ao](?![\p{L}])/giu, "$1 $2o")
    .replace(/\b(free tour) et (authentique|privée|exclusive)(?![\p{L}])/giu, (_m, t: string, adj: string) => `${t} ${MASCULINO_FR[adj.toLowerCase()] ?? adj}`);
  out = out.replace(LEFTOVER, "");
  return out
    .replace(/\b(free tour)(?:\s*[:\-–—,]?\s*free tour)+/gi, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.:;)])/g, "$1")
    .trim();
}

/** Título visible en el sitio y en Google: sin la marca de la plataforma (REQ-1241) y sin «gratuito» (REQ-11573). */
// REQ-11573
export function scrubTitle(text: string | null | undefined): string {
  return tituloSinGratuito(scrubName(text));
}

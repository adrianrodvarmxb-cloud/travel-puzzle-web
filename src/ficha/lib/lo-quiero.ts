/**
 * REQ-11788 · Texto único del botón que elige una experiencia: «Lo quiero» (REQ-220; Orange y Telcel), en los 6 idiomas,
 * y la línea que dice qué sigue. Las etapas de compra siguen con «Continuar» y «Pagar». Puro.
 */
import type { FichaLang } from "./model";

// REQ-11788
export const LO_QUIERO: Record<FichaLang, string> = {
  es: "Lo quiero", en: "I want it", pt: "Eu quero", fr: "Je le veux", de: "Will ich", it: "Lo voglio",
};

/** Bajo el botón con el horario ya elegido (calendario). */
// REQ-11788
export const SIGUE_PERSONAS: Record<FichaLang, string> = {
  es: "Eliges personas y datos en el siguiente paso.",
  en: "You choose travelers and details in the next step.",
  pt: "Você escolhe pessoas e dados na próxima etapa.",
  fr: "Vous choisissez les voyageurs et vos données à l'étape suivante.",
  de: "Personen und Daten wählen Sie im nächsten Schritt.",
  it: "Scegli persone e dati nel passaggio successivo.",
};

/** Bajo el botón de Tangol, donde la fecha todavía no se elige. */
// REQ-11788
export const SIGUE_FECHA: Record<FichaLang, string> = {
  es: "Eliges fecha y personas en el siguiente paso.",
  en: "You choose date and travelers in the next step.",
  pt: "Você escolhe data e pessoas na próxima etapa.",
  fr: "Vous choisissez la date et les voyageurs à l'étape suivante.",
  de: "Datum und Personen wählen Sie im nächsten Schritt.",
  it: "Scegli data e persone nel passaggio successivo.",
};

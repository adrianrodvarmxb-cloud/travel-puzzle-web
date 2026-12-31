/**
 * REQ-10815 · Ficha única, ola 7, bloque 5 «Datos clave» (plan §3): duración, horarios, idioma, temporada,
 * dificultad 1–5 (decisión 12), edades y, REQ-10898, hora de salida y mínimo de personas, sin casillas vacías: la fila sin dato no sale y nunca dice «N/D».
 * REQ-11065 (pedido de ficha M1): además la cancelación como etiqueta corta («Gratis hasta 24 h antes») y la dificultad
 * se nombra «Esfuerzo físico»; el bloque los pinta en una sola fila con íconos.
 * Etiquetas en los seis idiomas del sitio aquí mismo (las traducciones de la ficha vieja no las tienen en todos);
 * duración sin `Intl` (INC-001). Puro.
 */
import type { FichaKeyFacts, FichaLang } from "./model";
import { edadPermitidaTexto, rangoEdad } from "./edad-permitida"; // REQ-11775
import { cardDuration } from "@/tours/lib/experience-card";
import { guideLanguageName } from "@/tours/lib/filters-copy";

export type KeyFactId = "duracion" | "horarios" | "idiomas" | "cancelacion" | "minimo" | "maximo" | "grupo" | "temporada" | "dificultad" | "permitida" | "edades";
export interface KeyFactRow { id: KeyFactId; label: string; value: string }

interface Copy {
  labels: Record<Exclude<KeyFactId, "permitida">, string>;
  of: string;
  people: (n: number) => string;
  group: { private: string; mixed: string };
  cancel: { h: (n: number) => string; d: (n: number) => string };
}
const COPY: Record<FichaLang, Copy> = {
  es: {
    labels: { duracion: "Duración", horarios: "Hora de salida", idiomas: "Idioma del guía", cancelacion: "Cancelación", minimo: "Mínimo de personas", maximo: "Máximo de personas", grupo: "Tipo de grupo", temporada: "Temporada", dificultad: "Esfuerzo físico", edades: "Edad de niño" },
    of: "de", people: (n) => `${n} ${n === 1 ? "persona" : "personas"}`,
    group: { private: "Privado", mixed: "Privado o compartido" },
    cancel: { h: (n) => `Gratis hasta ${n} h antes`, d: (n) => `Gratis hasta ${n} días antes` },
  },
  en: {
    labels: { duracion: "Duration", horarios: "Departure time", idiomas: "Guide language", cancelacion: "Cancellation", minimo: "Minimum group", maximo: "Maximum group", grupo: "Group type", temporada: "Season", dificultad: "Physical effort", edades: "Child age" },
    of: "of", people: (n) => `${n} ${n === 1 ? "person" : "people"}`,
    group: { private: "Private", mixed: "Private or shared" },
    cancel: { h: (n) => `Free up to ${n} h before`, d: (n) => `Free up to ${n} days before` },
  },
  pt: {
    labels: { duracion: "Duração", horarios: "Hora de saída", idiomas: "Idioma do guia", cancelacion: "Cancelamento", minimo: "Mínimo de pessoas", maximo: "Máximo de pessoas", grupo: "Tipo de grupo", temporada: "Temporada", dificultad: "Esforço físico", edades: "Idade de criança" },
    of: "de", people: (n) => `${n} ${n === 1 ? "pessoa" : "pessoas"}`,
    group: { private: "Privado", mixed: "Privado ou compartilhado" },
    cancel: { h: (n) => `Grátis até ${n} h antes`, d: (n) => `Grátis até ${n} dias antes` },
  },
  fr: {
    labels: { duracion: "Durée", horarios: "Heure de départ", idiomas: "Langue du guide", cancelacion: "Annulation", minimo: "Minimum de personnes", maximo: "Maximum de personnes", grupo: "Type de groupe", temporada: "Saison", dificultad: "Effort physique", edades: "Âge enfant" },
    of: "sur", people: (n) => `${n} ${n === 1 ? "personne" : "personnes"}`,
    group: { private: "Privé", mixed: "Privé ou partagé" },
    cancel: { h: (n) => `Gratuite jusqu’à ${n} h avant`, d: (n) => `Gratuite jusqu’à ${n} jours avant` },
  },
  de: {
    labels: { duracion: "Dauer", horarios: "Abfahrtszeit", idiomas: "Sprache des Guides", cancelacion: "Stornierung", minimo: "Mindestteilnehmer", maximo: "Maximale Teilnehmer", grupo: "Gruppenart", temporada: "Saison", dificultad: "Körperliche Anstrengung", edades: "Kinderalter" },
    of: "von", people: (n) => `${n} ${n === 1 ? "Person" : "Personen"}`,
    group: { private: "Privat", mixed: "Privat oder geteilt" },
    cancel: { h: (n) => `Kostenlos bis ${n} h vorher`, d: (n) => `Kostenlos bis ${n} Tage vorher` },
  },
  it: {
    labels: { duracion: "Durata", horarios: "Orario di partenza", idiomas: "Lingua della guida", cancelacion: "Cancellazione", minimo: "Minimo di persone", maximo: "Massimo di persone", grupo: "Tipo di gruppo", temporada: "Stagione", dificultad: "Sforzo fisico", edades: "Età bambino" },
    of: "su", people: (n) => `${n} ${n === 1 ? "persona" : "persone"}`,
    group: { private: "Privato", mixed: "Privato o condiviso" },
    cancel: { h: (n) => `Gratis fino a ${n} h prima`, d: (n) => `Gratis fino a ${n} giorni prima` },
  },
};

const clean = (s: string | null | undefined) => (s ?? "").trim() || null;

/** REQ-11065 (pedido de ficha M1): la cancelación entra a los datos clave como etiqueta corta; el texto completo va solo en Condiciones (REQ-10998). */
export interface KeyFactsExtra { cancellationHours?: number | null; /** REQ-12344: sin plazo gratis pero con tramos, su resumen corto; el renglón no desaparece. */ cancellationTiers?: string | null }

const cancelValue = (hours: number | null | undefined, c: Copy): string | null =>
  typeof hours === "number" && Number.isFinite(hours) && hours > 0 ? (hours >= 72 && hours % 24 === 0 ? c.cancel.d(hours / 24) : c.cancel.h(hours)) : null;

// REQ-10815 REQ-11065
export function keyFactsRows(f: FichaKeyFacts, lang: FichaLang, extra: KeyFactsExtra = {}): KeyFactRow[] {
  const c = COPY[lang] ?? COPY.es;
  const langs = [...new Set(f.languages.map((l) => l.trim().toLowerCase()).filter(Boolean))].map((l) => guideLanguageName(l, lang));
  const permitida = edadPermitidaTexto(f.allowedAge, lang); // REQ-11775
  const values: Record<KeyFactId, string | null> = {
    // REQ-10870: el texto del proveedor manda (es el mismo que lleva el marcado); si no, de los minutos.
    duracion: clean(f.durationText) ?? (f.durationMinutes ? cardDuration({ minutes: f.durationMinutes }, lang) : null),
    horarios: clean(f.schedule),
    idiomas: langs.length ? langs.join(", ") : null,
    cancelacion: cancelValue(extra.cancellationHours, c) ?? clean(extra.cancellationTiers), // REQ-11065 REQ-12344
    minimo: f.minPax && f.minPax > 0 ? c.people(f.minPax) : null, // REQ-10898
    maximo: f.maxPax && f.maxPax > 0 ? c.people(f.maxPax) : null, // REQ-10916
    grupo: f.group ? c.group[f.group] : null, // REQ-10935
    temporada: clean(f.season),
    dificultad: f.difficulty ? `${f.difficulty} ${c.of} 5` : null,
    permitida: permitida?.value ?? null, // REQ-11775
    edades: f.ages && f.ages.childTo >= f.ages.childFrom ? rangoEdad(f.ages.childFrom, f.ages.childTo, lang) : null,
  };
  return (Object.keys(values) as KeyFactId[]).flatMap((id) => (values[id] ? [{ id, label: id === "permitida" ? permitida!.label : c.labels[id], value: values[id] as string }] : []));
}

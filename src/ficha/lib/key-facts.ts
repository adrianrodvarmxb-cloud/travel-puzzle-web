/**
 * REQ-10815 · Ficha única, ola 7, bloque 5 «Datos clave» (plan §3): duración, horarios, idioma, temporada,
 * dificultad 1–5 (decisión 12), edades y, REQ-10898, hora de salida y mínimo de personas, sin casillas vacías: la fila sin dato no sale y nunca dice «N/D».
 * REQ-11065 (pedido de ficha M1): además la cancelación como etiqueta corta («Gratis hasta 24 h antes») y la dificultad
 * se nombra «Esfuerzo físico»; el bloque los pinta en una sola fila con íconos.
 * Etiquetas en los seis idiomas del sitio aquí mismo (las traducciones de la ficha vieja no las tienen en todos);
 * duración sin `Intl` (INC-001). Puro.
 */
import type { FichaKeyFacts, FichaLang } from "./model";
import { cardDuration } from "@/tours/lib/experience-card";
import { guideLanguageName } from "@/tours/lib/filters-copy";

export type KeyFactId = "duracion" | "horarios" | "idiomas" | "cancelacion" | "servicio" | "minimo" | "temporada" | "dificultad" | "edades";
export interface KeyFactRow { id: KeyFactId; label: string; value: string }

interface Copy {
  labels: Record<KeyFactId, string>;
  of: string;
  years: (a: number, b: number) => string;
  people: (n: number) => string;
  /** REQ-10935: tope del grupo, con o sin mínimo; «grupo» nombra la casilla cuando hay tope. */
  group: { label: string; upTo: (n: number) => string; range: (a: number, b: number) => string };
  /** REQ-10935: solo lo que declaran las opciones del viaje. */
  service: { private: string; both: string };
  cancel: { h: (n: number) => string; d: (n: number) => string };
}
const COPY: Record<FichaLang, Copy> = {
  es: {
    labels: { duracion: "Duración", horarios: "Hora de salida", idiomas: "Idioma del guía", cancelacion: "Cancelación", servicio: "Tipo de servicio", minimo: "Mínimo de personas", temporada: "Temporada", dificultad: "Esfuerzo físico", edades: "Edad de niño" },
    of: "de", years: (a, b) => `${a} a ${b} años`, people: (n) => `${n} ${n === 1 ? "persona" : "personas"}`,
    group: { label: "Tamaño de grupo", upTo: (n) => (n === 1 ? "Hasta 1 persona" : `Hasta ${n} personas`), range: (a, b) => `${a} a ${b} personas` }, service: { private: "Privado", both: "Privado o en grupo" },
    cancel: { h: (n) => `Gratis hasta ${n} h antes`, d: (n) => `Gratis hasta ${n} días antes` },
  },
  en: {
    labels: { duracion: "Duration", horarios: "Departure time", idiomas: "Guide language", cancelacion: "Cancellation", servicio: "Service type", minimo: "Minimum group", temporada: "Season", dificultad: "Physical effort", edades: "Child age" },
    of: "of", years: (a, b) => `${a} to ${b} years`, people: (n) => `${n} ${n === 1 ? "person" : "people"}`,
    group: { label: "Group size", upTo: (n) => (n === 1 ? "Up to 1 person" : `Up to ${n} people`), range: (a, b) => `${a} to ${b} people` }, service: { private: "Private", both: "Private or group" },
    cancel: { h: (n) => `Free up to ${n} h before`, d: (n) => `Free up to ${n} days before` },
  },
  pt: {
    labels: { duracion: "Duração", horarios: "Hora de saída", idiomas: "Idioma do guia", cancelacion: "Cancelamento", servicio: "Tipo de serviço", minimo: "Mínimo de pessoas", temporada: "Temporada", dificultad: "Esforço físico", edades: "Idade de criança" },
    of: "de", years: (a, b) => `${a} a ${b} anos`, people: (n) => `${n} ${n === 1 ? "pessoa" : "pessoas"}`,
    group: { label: "Tamanho do grupo", upTo: (n) => (n === 1 ? "Até 1 pessoa" : `Até ${n} pessoas`), range: (a, b) => `${a} a ${b} pessoas` }, service: { private: "Privado", both: "Privado ou em grupo" },
    cancel: { h: (n) => `Grátis até ${n} h antes`, d: (n) => `Grátis até ${n} dias antes` },
  },
  fr: {
    labels: { duracion: "Durée", horarios: "Heure de départ", idiomas: "Langue du guide", cancelacion: "Annulation", servicio: "Type de service", minimo: "Minimum de personnes", temporada: "Saison", dificultad: "Effort physique", edades: "Âge enfant" },
    of: "sur", years: (a, b) => `${a} à ${b} ans`, people: (n) => `${n} ${n === 1 ? "personne" : "personnes"}`,
    group: { label: "Taille du groupe", upTo: (n) => (n === 1 ? "Jusqu’à 1 personne" : `Jusqu’à ${n} personnes`), range: (a, b) => `${a} à ${b} personnes` }, service: { private: "Privé", both: "Privé ou en groupe" },
    cancel: { h: (n) => `Gratuite jusqu’à ${n} h avant`, d: (n) => `Gratuite jusqu’à ${n} jours avant` },
  },
  de: {
    labels: { duracion: "Dauer", horarios: "Abfahrtszeit", idiomas: "Sprache des Guides", cancelacion: "Stornierung", servicio: "Art der Tour", minimo: "Mindestteilnehmer", temporada: "Saison", dificultad: "Körperliche Anstrengung", edades: "Kinderalter" },
    of: "von", years: (a, b) => `${a} bis ${b} Jahre`, people: (n) => `${n} ${n === 1 ? "Person" : "Personen"}`,
    group: { label: "Gruppengröße", upTo: (n) => (n === 1 ? "Bis zu 1 Person" : `Bis zu ${n} Personen`), range: (a, b) => `${a} bis ${b} Personen` }, service: { private: "Privat", both: "Privat oder in der Gruppe" },
    cancel: { h: (n) => `Kostenlos bis ${n} h vorher`, d: (n) => `Kostenlos bis ${n} Tage vorher` },
  },
  it: {
    labels: { duracion: "Durata", horarios: "Orario di partenza", idiomas: "Lingua della guida", cancelacion: "Cancellazione", servicio: "Tipo di servizio", minimo: "Minimo di persone", temporada: "Stagione", dificultad: "Sforzo fisico", edades: "Età bambino" },
    of: "su", years: (a, b) => `${a}–${b} anni`, people: (n) => `${n} ${n === 1 ? "persona" : "persone"}`,
    group: { label: "Dimensione del gruppo", upTo: (n) => (n === 1 ? "Fino a 1 persona" : `Fino a ${n} persone`), range: (a, b) => `Da ${a} a ${b} persone` }, service: { private: "Privato", both: "Privato o in gruppo" },
    cancel: { h: (n) => `Gratis fino a ${n} h prima`, d: (n) => `Gratis fino a ${n} giorni prima` },
  },
};

const clean = (s: string | null | undefined) => (s ?? "").trim() || null;

/** REQ-11065 (pedido de ficha M1): la cancelación entra a los datos clave como etiqueta corta; el texto completo va solo en Condiciones (REQ-10998). */
export interface KeyFactsExtra { cancellationHours?: number | null }

const cancelValue = (hours: number | null | undefined, c: Copy): string | null =>
  typeof hours === "number" && Number.isFinite(hours) && hours > 0 ? (hours >= 72 && hours % 24 === 0 ? c.cancel.d(hours / 24) : c.cancel.h(hours)) : null;

/** REQ-10935: mínimo y tope en una sola casilla; sin tope, la de hoy («Mínimo de personas»); sin dato, ninguna. */
function groupValue(min: number | null | undefined, max: number | null | undefined, c: Copy): string | null {
  const a = min && min > 0 ? min : null;
  if (!max || max <= 0) return a ? c.people(a) : null; // REQ-10898
  if (!a || a > max) return c.group.upTo(max);
  return a === max ? c.people(max) : c.group.range(a, max);
}

// REQ-10815 REQ-11065 REQ-10935
export function keyFactsRows(f: FichaKeyFacts, lang: FichaLang, extra: KeyFactsExtra = {}): KeyFactRow[] {
  const c = COPY[lang] ?? COPY.es;
  const langs = [...new Set(f.languages.map((l) => l.trim().toLowerCase()).filter(Boolean))].map((l) => guideLanguageName(l, lang));
  const values: Record<KeyFactId, string | null> = {
    // REQ-10870: el texto del proveedor manda (es el mismo que lleva el marcado); si no, de los minutos.
    duracion: clean(f.durationText) ?? (f.durationMinutes ? cardDuration({ minutes: f.durationMinutes }, lang) : null),
    horarios: clean(f.schedule),
    idiomas: langs.length ? langs.join(", ") : null,
    cancelacion: cancelValue(extra.cancellationHours, c), // REQ-11065
    servicio: f.service ? c.service[f.service] : null, // REQ-10935
    minimo: groupValue(f.minPax, f.maxPax, c), // REQ-10898 REQ-10935
    temporada: clean(f.season),
    dificultad: f.difficulty ? `${f.difficulty} ${c.of} 5` : null,
    edades: f.ages && f.ages.childTo >= f.ages.childFrom ? c.years(f.ages.childFrom, f.ages.childTo) : null,
  };
  const label = (id: KeyFactId) => (id === "minimo" && f.maxPax && f.maxPax > 0 ? c.group.label : c.labels[id]);
  return (Object.keys(values) as KeyFactId[]).flatMap((id) => (values[id] ? [{ id, label: label(id), value: values[id] as string }] : []));
}

/**
 * REQ-12443: la nota de cada adicional no entra a las traducciones guardadas (`sourceStrings`), así que salía en español
 * en los 6 idiomas. Son frases fijas de `imports/*.json`; la prueba falla si una carga trae una nueva sin traducir. Puro.
 */
import type { FichaLang } from "./model";

type Otros = "en" | "pt" | "fr" | "de" | "it";

const NOTAS: Record<string, Record<Otros, string>> = {
  "Suplemento por persona; varía por temporada y día de salida.": {
    en: "Supplement per person; varies by season and departure day.",
    pt: "Suplemento por pessoa; varia conforme a temporada e o dia de saída.",
    fr: "Supplément par personne ; varie selon la saison et le jour de départ.",
    de: "Zuschlag pro Person; abhängig von Saison und Abfahrtstag.",
    it: "Supplemento a persona; varia in base alla stagione e al giorno di partenza.",
  },
  "Precio por persona en habitación doble; incluye el traslado adicional.": {
    en: "Price per person in a double room; includes the additional transfer.",
    pt: "Preço por pessoa em quarto duplo; inclui o traslado adicional.",
    fr: "Prix par personne en chambre double ; le transfert supplémentaire est inclus.",
    de: "Preis pro Person im Doppelzimmer; der zusätzliche Transfer ist inbegriffen.",
    it: "Prezzo a persona in camera doppia; include il trasferimento aggiuntivo.",
  },
  "Traslados al parque aparte; en festivos de mayo y octubre se consulta.": {
    en: "Transfers to the park are not included; on May and October holidays, please ask.",
    pt: "Traslados ao parque à parte; nos feriados de maio e outubro, sob consulta.",
    fr: "Transferts vers le parc en supplément ; les jours fériés de mai et d’octobre, sur demande.",
    de: "Transfers zum Park separat; an Feiertagen im Mai und Oktober auf Anfrage.",
    it: "Trasferimenti al parco a parte; nei festivi di maggio e ottobre su richiesta.",
  },
  "Clase turista, con tasas; lo emite Fantástica China y los horarios dependen de la aerolínea.": {
    en: "Economy class, taxes included; issued by Fantástica China, and schedules depend on the airline.",
    pt: "Classe econômica, com taxas; emitido pela Fantástica China, e os horários dependem da companhia aérea.",
    fr: "Classe économique, taxes incluses ; émis par Fantástica China, les horaires dépendent de la compagnie aérienne.",
    de: "Economy-Klasse inklusive Steuern; ausgestellt von Fantástica China, die Flugzeiten bestimmt die Fluggesellschaft.",
    it: "Classe economica, tasse incluse; emesso da Fantástica China, gli orari dipendono dalla compagnia aerea.",
  },
  "Suplemento por persona; varía por categoría y temporada.": {
    en: "Supplement per person; varies by category and season.",
    pt: "Suplemento por pessoa; varia conforme a categoria e a temporada.",
    fr: "Supplément par personne ; varie selon la catégorie et la saison.",
    de: "Zuschlag pro Person; abhängig von Kategorie und Saison.",
    it: "Supplemento a persona; varia in base alla categoria e alla stagione.",
  },
  "Suplemento por persona sobre el precio en doble; varía por categoría de hotel.": {
    en: "Supplement per person on top of the double-room price; varies by hotel category.",
    pt: "Suplemento por pessoa sobre o preço em quarto duplo; varia conforme a categoria do hotel.",
    fr: "Supplément par personne en plus du prix en chambre double ; varie selon la catégorie d’hôtel.",
    de: "Zuschlag pro Person auf den Doppelzimmerpreis; abhängig von der Hotelkategorie.",
    it: "Supplemento a persona sul prezzo in camera doppia; varia in base alla categoria dell’hotel.",
  },
  "Bajo solicitud; los emite la aerolínea y sus cambios y cancelaciones siguen su política.": {
    en: "On request; issued by the airline, whose change and cancellation policy applies.",
    pt: "Sob consulta; emitidos pela companhia aérea, cuja política de alterações e cancelamentos se aplica.",
    fr: "Sur demande ; émis par la compagnie aérienne, dont la politique de modification et d’annulation s’applique.",
    de: "Auf Anfrage; ausgestellt von der Fluggesellschaft, deren Umbuchungs- und Stornobedingungen gelten.",
    it: "Su richiesta; emessi dalla compagnia aerea, di cui valgono le condizioni di modifica e cancellazione.",
  },
  "Precio según hotel y temporada.": {
    en: "Price depends on hotel and season.",
    pt: "Preço conforme o hotel e a temporada.",
    fr: "Prix selon l’hôtel et la saison.",
    de: "Preis je nach Hotel und Saison.",
    it: "Prezzo in base all’hotel e alla stagione.",
  },
  "Suplemento por persona; varía por temporada.": {
    en: "Supplement per person; varies by season.",
    pt: "Suplemento por pessoa; varia conforme a temporada.",
    fr: "Supplément par personne ; varie selon la saison.",
    de: "Zuschlag pro Person; abhängig von der Saison.",
    it: "Supplemento a persona; varia in base alla stagione.",
  },
  "Suplemento por persona sobre el precio en doble; varía por hotel.": {
    en: "Supplement per person on top of the double-room price; varies by hotel.",
    pt: "Suplemento por pessoa sobre o preço em quarto duplo; varia conforme o hotel.",
    fr: "Supplément par personne en plus du prix en chambre double ; varie selon l’hôtel.",
    de: "Zuschlag pro Person auf den Doppelzimmerpreis; abhängig vom Hotel.",
    it: "Supplemento a persona sul prezzo in camera doppia; varia in base all’hotel.",
  },
  "Lo emite Exotic Escapes o su proveedor aéreo; horarios, cambios y cancelaciones siguen la política de la aerolínea, con su asistencia.": {
    en: "Issued by Exotic Escapes or its air supplier; schedules, changes and cancellations follow the airline’s policy, with their assistance.",
    pt: "Emitido pela Exotic Escapes ou seu fornecedor aéreo; horários, alterações e cancelamentos seguem a política da companhia aérea, com a assistência deles.",
    fr: "Émis par Exotic Escapes ou son fournisseur aérien ; horaires, modifications et annulations suivent la politique de la compagnie aérienne, avec leur assistance.",
    de: "Ausgestellt von Exotic Escapes oder dessen Flugpartner; Flugzeiten, Umbuchungen und Stornierungen richten sich nach den Bedingungen der Fluggesellschaft, mit deren Unterstützung.",
    it: "Emesso da Exotic Escapes o dal suo fornitore aereo; orari, modifiche e cancellazioni seguono le condizioni della compagnia aerea, con la loro assistenza.",
  },
  "Plazas limitadas: resérvalo con 30 días y copia del pasaporte.": {
    en: "Limited places: book 30 days ahead and send a copy of your passport.",
    pt: "Vagas limitadas: reserve com 30 dias de antecedência e envie cópia do passaporte.",
    fr: "Places limitées : réservez 30 jours à l’avance avec une copie du passeport.",
    de: "Begrenzte Plätze: 30 Tage im Voraus mit Reisepasskopie buchen.",
    it: "Posti limitati: prenota con 30 giorni di anticipo e invia una copia del passaporto.",
  },
};

// REQ-12443
export const notaAdicional = (es: string, lang: FichaLang): string => (lang === "es" ? es : NOTAS[es]?.[lang] ?? es);

/**
 * REQ-11357 (frente #1206; auditoría con API, hallazgo 5): lo que el voucher y el recordatorio toman de la ficha del
 * tour (modelo común de la ficha única): punto de encuentro con enlace a Google Maps, duración, idioma del guía, qué
 * llevar, horas para cancelar y si la opción incluye recogida. Puro: recibe la parte de la ficha que necesita (ISP).
 */
import type { FichaMeeting } from "@/ficha/lib/model";

export type DetalleLang = "es" | "en" | "pt" | "fr" | "de" | "it"; // REQ-11539

/** La parte del modelo de la ficha que se usa (FichaModel la cumple). */
export interface FichaParaDetalle {
  provider: string;
  city: { name: string };
  country: { code: string; name: string };
  meeting: FichaMeeting;
  meetingText?: string | null;
  facts: { durationMinutes: number | null; durationText?: string | null; languages: string[] };
  whatToBring: string[];
  cancellation: { hours: number | null; text: string | null } | null;
  options: { id: string; transferIncluded: boolean | null }[];
}

export interface DetalleTour {
  /** Texto del punto de encuentro; null si la ficha no lo da. */
  puntoEncuentro: string | null;
  /** Enlace de Google Maps (coordenadas si las hay; si no, búsqueda por texto + ciudad). */
  mapsUrl: string | null;
  duracionMin: number | null;
  duracion: string | null;
  idiomas: string | null;
  queLlevar: string[];
  horasCancelacion: number | null;
  ciudad: string | null;
  pais: string | null;
  /** Id del proveedor de la ficha (`tangol`, `bigbus`…). */
  proveedor: string;
  /** La opción reservada incluye recogida en el hotel (true/false) o no se sabe (null). */
  recogida: boolean | null;
}

const IDIOMA: Record<DetalleLang, Record<string, string>> = {
  es: { es: "Español", en: "Inglés", pt: "Portugués", fr: "Francés", de: "Alemán", it: "Italiano" },
  en: { es: "Spanish", en: "English", pt: "Portuguese", fr: "French", de: "German", it: "Italian" },
  // REQ-11539
  pt: { es: "Espanhol", en: "Inglês", pt: "Português", fr: "Francês", de: "Alemão", it: "Italiano" },
  fr: { es: "Espagnol", en: "Anglais", pt: "Portugais", fr: "Français", de: "Allemand", it: "Italien" },
  de: { es: "Spanisch", en: "Englisch", pt: "Portugiesisch", fr: "Französisch", de: "Deutsch", it: "Italienisch" },
  it: { es: "Spagnolo", en: "Inglese", pt: "Portoghese", fr: "Francese", de: "Tedesco", it: "Italiano" },
};
// REQ-11539: «N día(s)» en cada idioma.
const DIA: Record<DetalleLang, [string, string]> = { es: ["día", "días"], en: ["day", "days"], pt: ["dia", "dias"], fr: ["jour", "jours"], de: ["Tag", "Tage"], it: ["giorno", "giorni"] };

/** "90" → "1 h 30 min"; "120" → "2 h"; "45" → "45 min". */
// REQ-11357
export function duracionTexto(min: number | null, lang: DetalleLang): string | null {
  if (!min || min <= 0) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h >= 24 && m === 0 && h % 24 === 0) {
    const d = h / 24;
    return `${d} ${DIA[lang][d === 1 ? 0 : 1]}`; // REQ-11539
  }
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** Google Maps: con coordenadas, el punto exacto; con texto, la búsqueda «punto, ciudad». */
// REQ-11357
export function mapsUrl(meeting: FichaMeeting | null, texto: string | null, ciudad: string | null): string | null {
  if (meeting && meeting.kind === "exact" && Number.isFinite(meeting.lat) && Number.isFinite(meeting.lng)) {
    return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${meeting.lat},${meeting.lng}` }).toString()}`;
  }
  const q = [texto?.trim(), ciudad?.trim()].filter(Boolean).join(", ");
  return texto?.trim() ? `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: q }).toString()}` : null;
}

/** Lo que el voucher y el recordatorio toman de la ficha, para una opción. */
// REQ-11357
export function detalleDeFicha(f: FichaParaDetalle, opcion: string | null, lang: DetalleLang): DetalleTour {
  const punto = (f.meetingText ?? f.meeting.title ?? "").replace(/\s+/g, " ").trim() || null;
  const idiomas = f.facts.languages.map((l) => IDIOMA[lang][l.toLowerCase()] ?? l).filter(Boolean);
  const op = opcion ? f.options.find((o) => o.id === opcion) : null;
  return {
    puntoEncuentro: punto,
    mapsUrl: mapsUrl(f.meeting, punto, f.city.name || null),
    duracionMin: f.facts.durationMinutes,
    duracion: f.facts.durationText?.trim() || duracionTexto(f.facts.durationMinutes, lang),
    idiomas: idiomas.length ? idiomas.join(", ") : null,
    queLlevar: f.whatToBring.map((s) => s.trim()).filter(Boolean).slice(0, 8),
    horasCancelacion: f.cancellation?.hours ?? null,
    ciudad: f.city.name || null,
    pais: f.country.code || null,
    proveedor: f.provider,
    recogida: op ? op.transferIncluded : null,
  };
}

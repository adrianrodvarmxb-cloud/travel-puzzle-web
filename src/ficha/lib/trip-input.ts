/**
 * REQ-10835 · Frente 2 (Mila con acceso a todo, #422), decisión 39 (REQ-10616: «la rama #468 se rehace sobre el modelo
 * común»). Arma la entrada del adaptador de viajes (`adapters/trip.ts`, REQ-10779) desde lo que ya guarda el sitio de un
 * viaje publicado: la fila validada (`StoredTrip`), sus traducciones, el nombre de la agencia y las banderas. Es el
 * mismo dato que ven las tarjetas y la ficha de /viajes (paridad por construcción, decisión 3), sin leer la base aquí.
 * - Textos en el idioma pedido con respaldo en español (`localized`), como la tarjeta (REQ-306).
 * - Galería con las URL públicas y absolutas de las imágenes (`imageUrl` sobre el dominio del sitio): Mila las manda por
 *   WhatsApp y Meta solo acepta https absolutas; nunca la llave interna sola.
 * - Ciudad y país principales: la primera ciudad y el primer país del viaje; el nombre del país con `countryName`.
 * - Formato con el clasificador oficial y la firma del PO (`tripFormat`, REQ-10756); el bloque de taxonomía sale de él.
 * - Mapa: punto exacto del primer punto de encuentro con coordenadas; sin él, lo que diga `fichaMapView` (zona solo con
 *   coordenadas de ciudad, que un viaje no trae: null).
 * Puro: sin Prisma, sin `fetch`, sin `process.env` (las banderas llegan por parámetro).
 */
import { DEFAULT_DICTIONARY } from "@/taxonomy/data";
import { tripToFicha, type TripInput } from "../adapters/trip";
import { displayTitle } from "./title-normalize";
import type { FichaLang, FichaModel } from "./model";
import type { StoredTrip } from "@/trips/manage";
import { localized, type Translations } from "@/trips/lib/translation";
import { imageUrl } from "@/trips/lib/image";
import { countryName } from "@/trips/lib/geo";
import { tripFormat } from "@/tours/lib/card-format";
import { taxonomyBlock } from "@/taxonomy/lib/block";
import { fichaMapView, type GeoFlagsEnv } from "@/map/lib/city-pin";
import { firstPoint } from "@/map/lib/coords";
import { isDayTripTrip } from "@/home/lib/experience-format";
import { slugify } from "@/destinations/lib/slug";
import { durationLabel } from "@/trips/lib/trip-facts";
import { tripCopy } from "@/trips/lib/copy";

export const TRIP_TAXONOMY_PROVIDER = "propios";

export interface TripFichaSource {
  trip: StoredTrip;
  translations: Translations | null | undefined;
  agencyName: string | null;
}

export interface TripFichaOptions {
  lang: FichaLang;
  /** Banderas del mapa (`ZONE_MAP_ENABLED`, …); se pasan, no se leen aquí. */
  env: GeoFlagsEnv;
  /** Dominio público del sitio (`SITE_URL`), para que las fotos salgan absolutas. */
  siteUrl: string;
  /** REQ-10598: hoy (AAAA-MM-DD) para la temporada; opcional (sin él, no sale). */
  today?: string | null;
}

/** `/api/viajes/foto/...` → `https://travelpuzzle.com.mx/api/viajes/foto/...`; una URL ya absoluta se respeta. */
// REQ-10835
export function absoluteUrl(siteUrl: string, path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${siteUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

const CON_GUIA = new Set<string>(DEFAULT_DICTIONARY.terminos.flatMap((x) => (x.eje === "formato" && x.guiaEnPersona ? [x.slug] : [])));

/** REQ-10940: la insignia «En español» sale solo si el viaje declara español (REQ-433) y su formato lleva guía en persona. */
// REQ-10940
export function spanishGuide(languages: readonly string[], format: string): boolean {
  return CON_GUIA.has(format) && languages.some((l) => l.trim().toLowerCase() === "es");
}

/** Entrada del adaptador desde el viaje guardado. Expuesta para probar cada pieza. */
// REQ-10835
export function tripFichaInput(s: TripFichaSource, o: TripFichaOptions): TripInput {
  const t = s.trip;
  const tr = s.translations ?? {};
  const title = displayTitle((t as { agencyId?: string | null }).agencyId ?? "propios", localized(tr, o.lang, "title", t.titleEs), o.lang); // REQ-11084
  const titleEn = localized(tr, "en", "title", t.titleEs);
  const dayTrip = isDayTripTrip({ kind: t.kind, durationDays: t.durationDays, titles: [t.titleEs, titleEn] });
  const format = tripFormat({ id: t.id, kind: t.kind, priceFrom: t.priceFrom, durationDays: t.durationDays, titles: [t.titleEs, titleEn], dayTrip, resumen: t.summaryEs ?? "" });
  const cityName = (t.cities[0] ?? "").trim();
  const code = (t.countries[0] ?? "").trim().toUpperCase();
  return {
    row: t as unknown as TripInput["row"],
    texts: {
      title,
      summary: localized(tr, o.lang, "summary", t.summaryEs ?? "") || null,
      description: localized(tr, o.lang, "description", t.descriptionEs ?? "") || null,
      endPoint: localized(tr, o.lang, "endPoint", t.endPoint ?? "") || null, // REQ-10901
      // REQ-11169: nombre y condición de cada adicional en el idioma pedido, con respaldo en español.
      extras: (t.extras ?? []).map((x, i) => ({
        name: localized(tr, o.lang, `extras.${i}.name`, x.name),
        condition: localized(tr, o.lang, `extras.${i}.condition`, (x as { condition?: string | null }).condition ?? ""),
      })),
    },
    gallery: t.images.map((im) => ({ url: absoluteUrl(o.siteUrl, imageUrl(im.key)), alt: im.alt?.trim() || null })),
    city: { slug: slugify(cityName), name: cityName },
    country: { code, name: code ? countryName(code, o.lang) : "" },
    lang: o.lang,
    taxonomy: taxonomyBlock({ formato: format, temas: [], atributos: spanishGuide(t.languages, format) ? ["idioma-es"] : [] }, { proveedor: TRIP_TAXONOMY_PROVIDER, lang: o.lang, decision11: true }),
    format,
    map: fichaMapView(firstPoint(t.meetingPoints), null, o.env),
    agencyName: s.agencyName,
    // REQ-10870: la misma duración que lleva el marcado de la ficha (`durationLabel`, REQ-576): paridad entre lo que se ve y lo que leen los bots.
    durationText: durationLabel(t, tripCopy(o.lang)),
    visaInfo: localized(tr, o.lang, "visaInfo", (t as { visaInfo?: string }).visaInfo ?? "") || null, // REQ-10907
    today: o.today ?? null, // REQ-10598
    countries: t.countries.map((c) => String(c ?? "").trim().toUpperCase()).filter(Boolean), // REQ-11473
  };
}

/** Modelo de la ficha de un viaje publicado (lo que `load.ts` valida después). */
// REQ-10835
export function tripFichaModel(s: TripFichaSource, o: TripFichaOptions): FichaModel {
  return tripToFicha(tripFichaInput(s, o));
}

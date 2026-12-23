// REQ-10835: entrada del adaptador de viajes desde el viaje guardado (fixture real). npx vitest run src/ficha/lib/trip-input.test.ts
import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";
import { tripFichaInput, tripFichaModel, type TripFichaSource } from "./trip-input";
import { checkFicha } from "../schemas/ficha";
import type { StoredTrip } from "@/trips/manage";

const source = (): TripFichaSource => ({ trip: fixture as unknown as StoredTrip, translations: { en: { title: { text: "Essential Malaysia", source: "x" } } } as never, agencyName: fixture.agencyName });
const env = { ZONE_MAP_ENABLED: "true", CITY_PIN_FALLBACK_ENABLED: "true" };
const siteUrl = "https://travelpuzzle.com.mx/";

describe("REQ-10835: viaje guardado → entrada del adaptador → modelo", () => {
  it("REQ-10835: arma textos, galería pública, ciudad y país principales y formato con el clasificador oficial", () => {
    const i = tripFichaInput(source(), { lang: "es", env, siteUrl });
    expect(i.texts.title).toBe(fixture.titleEs);
    expect(i.gallery[0]).toEqual({ url: `https://travelpuzzle.com.mx/api/viajes/foto/${fixture.images[0].key}`, alt: fixture.images[0].alt || null });
    expect(i.gallery.every((g) => g.url.startsWith("https://"))).toBe(true);
    expect(i.city).toEqual({ slug: "kuala-lumpur", name: "Kuala Lumpur" });
    expect(i.country).toEqual({ code: "MY", name: "Malasia" });
    expect(i.format).toBe("circuito");
    expect(i.taxonomy.tipo).toEqual({ slug: "circuito", label: expect.any(String) });
    expect(i.agencyName).toBe(fixture.agencyName);
  });
  it("REQ-10835: en inglés usa la traducción si existe y el español como respaldo", () => {
    const i = tripFichaInput(source(), { lang: "en", env, siteUrl });
    expect(i.texts.title).toBe("Essential Malaysia");
    expect(i.texts.summary).toBe(fixture.summaryEs);
    expect(i.country.name).toBe("Malaysia");
  });
  it("REQ-10835: el mapa es el punto exacto del primer punto de encuentro con coordenadas; sin coordenadas, null (sin centro inventado)", () => {
    const con = tripFichaInput(source(), { lang: "es", env, siteUrl });
    const p = (fixture.meetingPoints as { lat: number | null; lng: number | null }[]).find((m) => typeof m.lat === "number");
    if (p) expect(con.map).toMatchObject({ kind: "exact", lat: p.lat, lng: p.lng });
    const sin = tripFichaInput({ ...source(), trip: { ...(fixture as unknown as StoredTrip), meetingPoints: [{ name: "Hotel", lat: null, lng: null }] } as StoredTrip }, { lang: "es", env, siteUrl });
    expect(sin.map).toBeNull();
  });
  it("REQ-10835: el modelo resultante pasa el esquema y no trae teléfonos ni correos de la agencia", () => {
    const f = tripFichaModel(source(), { lang: "es", env, siteUrl });
    expect(checkFicha(f).ok).toBe(true);
    expect(f).toMatchObject({ provider: "propios", code: fixture.code, slug: fixture.slug, section: "experiencias" });
    expect(JSON.stringify(f)).not.toMatch(/@|\+\d{2} ?\d{2}/);
  });

  it("REQ-10870: la duración del modelo es la misma que dice el marcado de la ficha (`durationLabel`): «7 días» aquí; en un transporte con validez por opción, «24–48 h»", () => {
    const f = tripFichaModel(source(), { lang: "es", env, siteUrl });
    expect(f.facts.durationText).toBe("7 días");
    const bus = { ...(fixture as unknown as StoredTrip), kind: "transporte", durationDays: null, options: [{ ...fixture.options[0], name: "Pase 24 horas" }, { ...fixture.options[1], name: "Pase 48 horas" }] } as unknown as StoredTrip;
    const b = tripFichaModel({ trip: bus, translations: null, agencyName: null }, { lang: "es", env, siteUrl });
    expect(b.facts.durationText).toBe("24–48 h");
    expect(checkFicha(b).ok).toBe(true);
  });
});

// REQ-11084: el título de un viaje de agencia en Mayúsculas Por Palabra sale igual de normalizado en la ficha única y
// en la tarjeta de la plantilla de hoy (H1, `<title>` y JSON-LD leen la tarjeta): contrato REQ-580 name = H1.
import { toCard } from "@/trips/public-load";
describe("REQ-11084: título homologado en viajes de agencia", () => {
  it("REQ-11084: ficha única y tarjeta (H1 de hoy y marcado) dan el mismo título normalizado; en inglés, sin tocar", () => {
    const trip = { ...(fixture as unknown as StoredTrip), titleEs: "Excursion De Dia Completo A La Peninsula De Paracas" } as StoredTrip;
    const s = { ...source(), trip, translations: {} as never };
    const esperado = "Excursión de Día Completo a la Península de Paracas";
    expect(tripFichaInput(s, { lang: "es", env, siteUrl }).texts.title).toBe(esperado);
    expect(toCard({ ...trip, translations: {} }, "es", null).title).toBe(esperado);
    const en = { ...source(), trip, translations: { en: { title: { text: "Full Day Excursion To Paracas", source: "x" } } } as never };
    expect(tripFichaInput(en, { lang: "en", env, siteUrl }).texts.title).toBe("Full Day Excursion To Paracas");
  });
});

describe("REQ-10940: insignia «En español» solo con el dato", () => {
  const con = (languages: string[], kind = fixture.kind) => tripFichaInput({ ...source(), trip: { ...(fixture as unknown as StoredTrip), languages, kind } as StoredTrip }, { lang: "es", env, siteUrl }).taxonomy.atributos;
  it("REQ-10940: el viaje declara español y lleva guía: insignia; sin español o en un transporte, nada", () => {
    expect(con(["es", "en"])).toEqual([{ slug: "idioma-es", label: "En español" }]);
    expect(con(["en"])).toEqual([]);
    expect(con(["es"], "transporte")).toEqual([]);
  });
});

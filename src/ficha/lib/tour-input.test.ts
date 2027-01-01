// REQ-10843: entrada del adaptador de Tangol desde la fila de `Tour` tal como la guarda el sitio (fixture real, 17-11-2026).
import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/tangol/tour-43-glaciar-perito-moreno.json";
import { FIRMA_TOURS } from "@/taxonomy/lib/clasificacion-firmada";
import { tourFichaInput, tourFichaModel, tourFichaPath, tourFichaSource, type TourFichaSource } from "./tour-input";
import { checkFicha } from "../schemas/ficha";

const { translation, city, country, whatToBring, physicalRequirements, difficulty, providerNotes, childAgeFrom, childAgeTo, endPoint, infantAgeFrom, infantAgeTo, ...tour } = fixture;

/** La fila como la devuelve `getTourById` (traducciones del idioma, ciudad y país con sus JSON) + las columnas 0031/0032 por SQL. */
const source = (over: Partial<TourFichaSource> = {}): TourFichaSource => ({
  tour: {
    ...tour,
    translations: [{ language: "es", title: translation.title, brief: translation.brief, description: translation.description }, { language: "en", title: "Perito Moreno Glacier", brief: "Brief EN", description: "<p>EN</p>" }],
    city: { slug: city.slug, translations: { es: city.name, en: "El Calafate" }, lat: -50.34, lng: -72.26 },
    country: { code: "ARG", iso2: country.code, translations: { es: country.name, en: "Argentina" } },
  } as unknown as TourFichaSource["tour"],
  practical: { providerId: tour.providerId, providerTitle: tour.providerTitle, guideLanguages: tour.guideLanguages, excludes: tour.excludes, cancellationPolicy: tour.cancellationPolicy, availabilityRules: tour.availabilityRules, endPoint, whatToBring, physicalRequirements, difficulty, providerNotes, childAgeFrom, childAgeTo, infantAgeFrom, infantAgeTo },
  ...over,
});
const env = { ZONE_MAP_ENABLED: "true", TAXONOMY_BLOCK_ENABLED: "true", TAXONOMY_PUBLISH_ENABLED: "true" };

describe("REQ-11173: un partido de Tangol entra por el mismo adaptador", () => {
  it("REQ-11173: providerId «tangol-partidos» arma el modelo con asesor", () => {
    const base = source();
    const s = { ...base, tour: { ...base.tour, providerId: "tangol-partidos" } as TourFichaSource["tour"], practical: { ...base.practical, providerId: "tangol-partidos" } };
    const f = tourFichaModel(s, { lang: "es", env });
    expect(f).toMatchObject({ provider: "tangol-partidos", booking: { mode: "advisor" } });
  });
});

describe("REQ-10843: fila de Tour (Tangol) → entrada del adaptador → modelo", () => {
  it("REQ-10843: el mismo fixture que REQ-10777 pasa el esquema con los mismos bloques (paridad con la ficha pública)", () => {
    const f = tourFichaModel(source(), { lang: "es", env });
    expect(f).not.toBeNull();
    expect(checkFicha(f!).ok).toBe(true);
    expect(f).toMatchObject({ provider: "tangol", externalRef: "43", slug: "glaciar-perito-moreno", title: "Glaciar Perito Moreno", city: { slug: "el-calafate", name: "El Calafate" }, country: { code: "AR", name: "Argentina" } });
    expect(f!.whatToBring).toEqual(["Cámara de fotos.", "Ropa de abrigo.", "Lentes de sol.", "Dinero para gastos personales."]);
    expect(f!.facts.ages).toEqual({ childFrom: 3, childTo: 9, infantFrom: 0, infantTo: 2 }); // REQ-10646: también las edades de bebé
    expect(f!.price).toEqual({ amount: 98, currency: "USD", per: "person" });
    expect(f!.gallery).toHaveLength(6);
  });

  it("REQ-10843: el idioma pedido elige la traducción; sin ella, español; sin ninguna, el título del proveedor", () => {
    expect(tourFichaInput(source(), { lang: "en", env })!.translation.title).toBe("Perito Moreno Glacier");
    expect(tourFichaInput(source(), { lang: "pt", env })!.translation.title).toBe("Glaciar Perito Moreno");
    const s = source(); (s.tour as { translations: unknown[] }).translations = [];
    expect(tourFichaInput(s, { lang: "es", env })!.translation.title).toBe(tour.providerTitle);
  });

  it("REQ-11775: con las notas ya traducidas (REQ-11704), la edad se sigue leyendo de las notas en español", () => {
    const b = source();
    const s = { ...b, practical: { ...b.practical, providerNotes: "<p>Edad mínima: 14 años</p>" }, practica: { includes: [], excludes: [], meetingPoint: null, providerNotes: "<p>Bring a jacket.</p>" } };
    expect(tourFichaModel(s, { lang: "en", env })!.facts).toMatchObject({ ages: null, allowedAge: { min: 14, max: null } });
  });

  it("REQ-10843: sin las columnas 0031/0032 (practical null) la ficha sigue sin esos bloques; nunca inventa", () => {
    const f = tourFichaModel(source({ practical: null }), { lang: "es", env })!;
    expect(f.whatToBring).toEqual([]);
    expect(f.requirements).toEqual([]);
    expect(f.notes).toEqual([]);
    expect(f.facts.ages).toBeNull();
    expect(f.includes).toHaveLength(3); // viene de la fila, no de la 0032
  });

  it("REQ-10843: taxonomía con el clasificador oficial (excursión de un día, con tema) y mapa de zona con la ciudad cuando no hay punto exacto", () => {
    const i = tourFichaInput(source(), { lang: "es", env })!;
    expect(i.taxonomy.tipo?.slug).toBe("excursion-dia");
    expect(i.map).toMatchObject({ kind: "zone", lat: -50.34, lng: -72.26 });
    // Sin ZONE_MAP_ENABLED, sin mapa (nunca un centro por omisión).
    expect(tourFichaInput(source(), { lang: "es", env: {} })!.map).toBeNull();
    // Con punto exacto, el mapa de hoy.
    const s = source(); (s.tour as { meetingPoint: unknown }).meetingPoint = { title: "Plaza", coordinates: "-50.3,-72.2" };
    expect(tourFichaInput(s, { lang: "es", env })!.map).toMatchObject({ kind: "exact", lat: -50.3, lng: -72.2 });
  });

  it("REQ-11812: la ficha respeta el tipo firmado por el PO para ese tour, igual que la tarjeta", () => {
    const id = Object.values(FIRMA_TOURS.tours.caminata)[0];
    const s = source(); (s.tour as { id: string }).id = id;
    expect(tourFichaInput(s, { lang: "es", env })!.taxonomy.tipo?.slug).toBe("caminata");
  });

  it("REQ-10843: solo Tangol tiene adaptador; FREETOUR y otros proveedores devuelven null (nunca se arma a medias)", () => {
    const s = source(); (s.tour as { providerId: string }).providerId = "freetour";
    expect(tourFichaInput(s, { lang: "es", env })).toBeNull();
    expect(tourFichaModel(s, { lang: "es", env })).toBeNull();
    const b = source(); (b.tour as { providerId: string }).providerId = "bigbus";
    expect(tourFichaModel(b, { lang: "es", env })).toBeNull();
  });

  it("REQ-10843: la ruta pública es la de las tarjetas (`/destinos/<iso2>/<ciudad>/<slug>`); sin slug o ciudad sin slug, null", () => {
    expect(tourFichaPath(source().tour)).toBe("/destinos/ar/el-calafate/glaciar-perito-moreno");
    const s = source(); (s.tour as { slug: string | null }).slug = null;
    expect(tourFichaPath(s.tour)).toBeNull();
    const c = source(); (c.tour as { city: { slug: string | null } }).city.slug = null;
    expect(tourFichaPath(c.tour)).toBeNull();
  });

  it("REQ-10843: las columnas JSON que llegan como texto desde SQL se leen igual que por Prisma", () => {
    const s = tourFichaSource(source().tour, { guideLanguages: '["pt"]', excludes: '["Propinas"]', availabilityRules: JSON.stringify({ options: [{ code: 1, startTime: "08:00", hoursCancelation: 72 }, { code: 2, startTime: "10:00" }] }) });
    (s.tour as { includes: unknown }).includes = []; // REQ-11969: sin guía en «Incluye», manda la columna
    const f = tourFichaModel(s, { lang: "es", env })!;
    expect(f.facts.languages).toEqual(["pt"]);
    expect(f.excludes).toEqual(["Propinas"]);
    expect(f.facts.schedule).toBe("08:00 · 10:00");
    expect(f.cancellation).toEqual({ hours: 72, text: null });
  });

  it("REQ-10843: `tourFichaSource` junta la fila y la fila práctica (la práctica manda en lo que trae) sin tocar el resto", () => {
    const s = tourFichaSource(source().tour, { whatToBring: "<p>Solo gorra</p>", difficulty: null });
    expect(s.practical).toEqual({ whatToBring: "<p>Solo gorra</p>", difficulty: null });
    expect(tourFichaModel(s, { lang: "es", env })!.whatToBring).toEqual(["Solo gorra"]);
  });
});

// REQ-10973: el adaptador de FREETOUR montado en `tourFichaModel` (hasta hoy solo Tangol; FREETOUR devolvía null).
import freetourFixture from "../../../tests/fixtures/freetour/tour-30042-edimburgo.json";

const { translation: ftTr, city: ftCity, country: ftCountry, _fuente: _f, whatToBring: ftWtb, physicalRequirements: ftReq, difficulty: ftDif, providerNotes: ftNotes, childAgeFrom: ftCaf, childAgeTo: ftCat, ...ftTour } = freetourFixture as typeof freetourFixture & { _fuente?: unknown };
const freetourSource = (over: Partial<TourFichaSource> = {}): TourFichaSource => ({
  tour: {
    ...ftTour,
    translations: [{ language: "es", title: ftTr.title, brief: ftTr.brief, description: ftTr.description }, { language: "en", title: "Essential Edinburgh Free Tour", brief: null, description: "Old Town walk." }],
    city: { slug: ftCity.slug, translations: { es: ftCity.name, en: "Edinburgh" }, lat: 55.95, lng: -3.19 },
    country: { code: "GBR", iso2: ftCountry.code, translations: { es: ftCountry.name, en: "United Kingdom" } },
  } as unknown as TourFichaSource["tour"],
  practical: { whatToBring: ftWtb, physicalRequirements: ftReq, difficulty: ftDif, providerNotes: ftNotes, childAgeFrom: ftCaf, childAgeTo: ftCat },
  ...over,
});

describe("REQ-10973: fila de Tour (FREETOUR) → adaptador de FREETOUR → modelo, solo cuando se pide", () => {
  it("REQ-10973: sin pedirlo (por omisión), FREETOUR sigue en null: Mila, /reservar y la compra no cambian (decisión 42)", () => {
    expect(tourFichaModel(freetourSource(), { lang: "es", env })).toBeNull();
    expect(tourFichaModel(freetourSource(), { lang: "es", env, freetour: false })).toBeNull();
    expect(tourFichaInput(freetourSource(), { lang: "es", env, freetour: true })).toBeNull(); // la entrada de Tangol no se arma con FREETOUR
  });

  it("REQ-10973: con `freetour: true` el fixture real se arma con `freetourToFicha` y pasa el esquema: sin precio, punto exacto, idiomas, taxonomía", () => {
    const f = tourFichaModel(freetourSource(), { lang: "es", env, freetour: true });
    expect(f).not.toBeNull();
    expect(checkFicha(f!).ok).toBe(true);
    expect(f).toMatchObject({ provider: "freetour", externalRef: "30042", slug: ftTour.slug, title: "Free Tour Esencial de Edimburgo: Centro Histórico", city: { slug: "edimburgo", name: "Edimburgo" }, country: { code: "SCT", name: "Escocia" }, price: null });
    expect(f!.meeting).toMatchObject({ kind: "exact", lat: 55.94973722793411, lng: -3.1912206033568036 });
    expect(f!.facts.languages).toEqual(["de", "en", "es", "fr", "it"]);
    expect(f!.taxonomy.tipo).not.toBeNull();
    expect(f!.cancellation?.text).toBe("Cancelación gratis hasta el inicio del tour."); // REQ-10923
    expect(f!.booking).toEqual({ mode: "calendar", chargedBy: "none", leadHours: null });
  });

  it("REQ-10973: el idioma pedido elige la traducción y el nombre de la ciudad, como en Tangol", () => {
    const f = tourFichaModel(freetourSource(), { lang: "en", env, freetour: true })!;
    expect(f.title).toBe("Essential Edinburgh Free Tour");
    expect(f.city.name).toBe("Edinburgh");
    expect(f.cancellation?.text).toBe("Free cancellation until the tour starts.");
  });

  it("REQ-10973: las columnas 0031/0032 por SQL (texto) llegan a los bloques; sin fila práctica, esos bloques quedan vacíos (nunca inventa)", () => {
    const s = tourFichaSource(freetourSource().tour, { excludes: '["Propinas"]', whatToBring: "<p>Paraguas</p>", physicalRequirements: "Caminata ligera", difficulty: "Fácil", providerNotes: "Llega 10 minutos antes." });
    const f = tourFichaModel(s, { lang: "es", env, freetour: true })!;
    expect(f.excludes).toEqual(["Propinas"]);
    expect(f.whatToBring).toEqual(["Paraguas"]);
    expect(f.requirements).toEqual(["Caminata ligera"]);
    expect(f.notes).toEqual(["Llega 10 minutos antes."]);
    expect(f.facts.difficulty).toBe(1);
    const sin = tourFichaModel(freetourSource({ practical: null }), { lang: "es", env, freetour: true })!;
    expect(sin.excludes).toEqual([]);
    expect(sin.whatToBring).toEqual([]);
    expect(sin.notes).toEqual([]);
  });

  it("REQ-10973: sin punto exacto, mapa de zona con la ciudad (misma regla que Tangol); sin ZONE_MAP_ENABLED, sin mapa", () => {
    const s = freetourSource(); (s.tour as { meetingPoint: unknown }).meetingPoint = { title: "Plaza", coordinates: null };
    expect(tourFichaModel(s, { lang: "es", env, freetour: true })!.meeting).toMatchObject({ kind: "zone", lat: 55.95, lng: -3.19 });
    expect(tourFichaModel(s, { lang: "es", env: {}, freetour: true })!.meeting).toEqual({ kind: "none", title: "Plaza" });
  });

  it("REQ-10973: Tangol no cambia con la opción puesta; otro proveedor (bigbus) sigue en null", () => {
    expect(tourFichaModel(source(), { lang: "es", env, freetour: true })).toMatchObject({ provider: "tangol", externalRef: "43" });
    const b = source(); (b.tour as { providerId: string }).providerId = "bigbus";
    expect(tourFichaModel(b, { lang: "es", env, freetour: true })).toBeNull();
  });
});

// REQ-10925: las reglas de disponibilidad de la fila (o de la fila práctica por SQL) llegan al adaptador de FREETOUR.
describe("REQ-10925: `availabilityRules` de FREETOUR llega al adaptador y sale como «Hora de salida»", () => {
  it("REQ-10925: desde la fila de Tour (ya convertida) y desde la fila práctica por SQL (texto JSON); sin dato, null", () => {
    const s = freetourSource(); (s.tour as { availabilityRules?: unknown }).availabilityRules = { options: [{ startTime: "10:00" }, { startTime: "16:30" }] };
    expect(tourFichaModel(s, { lang: "es", env, freetour: true })!.facts.schedule).toBe("10:00 · 16:30");
    const sql = tourFichaSource(freetourSource().tour, { availabilityRules: '{"options":[{"startTime":"12:15"}]}' });
    expect(tourFichaModel(sql, { lang: "es", env, freetour: true })!.facts.schedule).toBe("12:15");
    expect(tourFichaModel(freetourSource(), { lang: "es", env, freetour: true })!.facts.schedule).toBeNull();
  });
});

// REQ-10778: adaptador de FREETOUR contra un fixture real (D1 de producción, 17-11-2026, datos públicos).
import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/freetour/tour-30042-edimburgo.json";
import { FREETOUR_FREE_CANCEL_TEXT, freeTourCancellation, freetourToFicha, type FreetourInput } from "./freetour";
import { checkFicha } from "../schemas/ficha";
import { conditionsView } from "../lib/conditions-view";
import { cancellationSummary } from "../lib/cancellation";
import { bookingSteps } from "@/trips/lib/booking-steps";

const base = (): FreetourInput => ({
  row: fixture as unknown as FreetourInput["row"],
  translation: fixture.translation,
  city: { slug: fixture.city.slug, name: fixture.city.name },
  country: fixture.country,
  lang: "es",
  taxonomy: { tipo: { slug: "free-tour", label: "Free tour" }, temas: [], atributos: [{ slug: "a-pie", label: "A pie" }, { slug: "guia-local", label: "Guía local" }] },
  map: { kind: "exact", lat: 55.9497, lng: -3.1912, directions: true },
});

describe("REQ-10778: FREETOUR → modelo de la ficha", () => {
  it("REQ-10778: el fixture real pasa el esquema; free tour sin precio, con punto exacto, nota visible y operador visible (como hoy)", () => {
    const f = freetourToFicha(base());
    expect(checkFicha(f).ok).toBe(true);
    expect(f).toMatchObject({ provider: "freetour", externalRef: "30042", section: "experiencias", title: "Free Tour Esencial de Edimburgo: Centro Histórico", price: null, operator: "Somos Escocia" });
    expect(f.rating).toEqual({ value: 4.83, count: 1387, favorite: false });
    expect(f.gallery.map((g) => g.url)).toHaveLength(3);
    expect(f.meeting).toEqual({ kind: "exact", lat: 55.9497, lng: -3.1912, title: "351 High Street (Royal Mile), frente a la Catedral de St. Giles." });
    expect(f.facts).toEqual({ durationMinutes: 120, schedule: null, languages: ["de", "en", "es", "fr", "it"], season: null, difficulty: null, ages: null });
    expect(f.includes).toContain("Guía local");
    expect(f.booking).toEqual({ mode: "calendar", chargedBy: "none", leadHours: null });
    expect(f.cancellation).toEqual({ hours: null, text: "Cancelación gratis hasta el inicio del tour." }); // gratis hasta el inicio (D3, REQ-10923)
  });
  it("REQ-10923: un free tour cancela «gratis hasta el inicio» en el idioma de la ficha (D3); nunca vacío ni «none»; el panel y el bloque 14 lo muestran", () => {
    const langs: FreetourInput["lang"][] = ["es", "en", "pt", "fr", "de", "it"];
    for (const lang of langs) {
      const f = freetourToFicha({ ...base(), lang });
      expect(f.cancellation?.hours).toBeNull();
      expect(f.cancellation?.text).toBe(FREETOUR_FREE_CANCEL_TEXT[lang]);
      expect(f.cancellation?.text).not.toMatch(/^\s*$|none/i);
    }
    expect(freeTourCancellation("en")).toEqual({ hours: null, text: "Free cancellation until the tour starts." });
    const f = freetourToFicha(base());
    expect(conditionsView(f.cancellation, "es", bookingSteps("es", { cardHold: false })).cancellation).toBe("Cancelación gratis hasta el inicio del tour.");
    expect(cancellationSummary(f.cancellation?.hours, "es") ?? f.cancellation?.text).toBe("Cancelación gratis hasta el inicio del tour.");
    // Un tour de pago no cambia (24 h, D3).
    expect(freetourToFicha({ ...base(), row: { ...base().row, priceValue: 25, priceCurrency: "EUR" } }).cancellation).toEqual({ hours: 24, text: null });
  });
  it("REQ-10778: «En breve» oculto (REQ-570) y la descripción va en párrafos sin reescribir (C2)", () => {
    const f = freetourToFicha(base());
    expect(f.brief).toBeNull();
    expect(f.descriptionHtml).toMatch(/^<p>En este recorrido hablaremos/);
    expect(f.descriptionHtml).toContain("</p><p>También visitaremos");
    expect(f.descriptionHtml).not.toMatch(/style=|<span/);
  });
  it("REQ-10778: un tour de pago lleva precio en EUR, cobra FREETOUR y cancela gratis hasta 24 h antes (D3, D5)", () => {
    const f = freetourToFicha({ ...base(), row: { ...base().row, priceValue: 25, priceCurrency: "EUR" } });
    expect(f.price).toEqual({ amount: 25, currency: "EUR", per: "person" });
    expect(f.booking).toEqual({ mode: "calendar", chargedBy: "provider", leadHours: null });
    expect(f.cancellation).toEqual({ hours: 24, text: null });
  });
  it("REQ-10778: «Favorito» solo con 4.9 y 180 reseñas (decisión 16); sin coordenadas y sin mapa, punto «none»", () => {
    expect(freetourToFicha({ ...base(), row: { ...base().row, rating: 4.9, reviewsNumber: 180 } }).rating?.favorite).toBe(true);
    expect(freetourToFicha({ ...base(), map: null }).meeting).toEqual({ kind: "none", title: "351 High Street (Royal Mile), frente a la Catedral de St. Giles." });
  });
  it("REQ-10778: nada de teléfonos ni correos del proveedor en el modelo", () => {
    const f = freetourToFicha({ ...base(), row: { ...base().row, providerPhone: "+44 7700 900000" } as never });
    expect(checkFicha(f).ok).toBe(true);
    expect(JSON.stringify(f)).not.toContain("7700 900000");
  });
});

// REQ-10924: paridad con la plantilla vieja: «No incluye» (bloque 10), «Antes de ir» (bloque 13) y «Condiciones» (bloque 14).
import { visibleBlocks } from "../lib/blocks";
import { includesView } from "../lib/practical-view";
import { beforeYouGoView } from "../lib/conditions-view";

const ctx = { faq: 0, freetourFaqEnabled: false, milaEnabled: false, reviews: 0, crossSell: 0, others: 0 } as Parameters<typeof visibleBlocks>[1];

describe("REQ-10924: FREETOUR lleva «No incluye», «Antes de ir» y «Condiciones» de su fila a la ficha única", () => {
  it("REQ-10924: sin dato en la fila (fixture real), los bloques 10 (solo con «No incluye») y 13 no salen y nada se inventa", () => {
    const f = freetourToFicha(base());
    expect(f.excludes).toEqual([]);
    expect(f.whatToBring).toEqual([]);
    expect(f.requirements).toEqual([]);
    expect(f.facts.difficulty).toBeNull();
    const blocks = visibleBlocks(f, ctx);
    expect(blocks).not.toContain("antes-de-ir");
    expect(includesView(f.includes, f.excludes).excludes).toEqual([]);
  });
  it("REQ-10924: con «No incluye», «Qué llevar», requisitos y dificultad en la fila (columnas 0031/0032, JSON como texto o lista), el adaptador los lleva a los bloques 10 y 13 y a los datos clave", () => {
    const row = {
      ...base().row,
      excludes: JSON.stringify(["Entradas a monumentos", "Comida y bebida"]),
      whatToBring: "Ropa cómoda\nParaguas",
      physicalRequirements: "<p>Caminata de 2 km por calles empedradas</p>",
      difficulty: "Fácil",
    };
    const f = freetourToFicha({ ...base(), row });
    expect(checkFicha(f).ok).toBe(true);
    expect(f.excludes).toEqual(["Entradas a monumentos", "Comida y bebida"]);
    expect(f.whatToBring).toEqual(["Ropa cómoda", "Paraguas"]);
    expect(f.requirements).toEqual(["Caminata de 2 km por calles empedradas"]);
    expect(f.facts.difficulty).toBe(1);
    expect(visibleBlocks(f, ctx)).toContain("antes-de-ir");
    expect(includesView(f.includes, f.excludes)).toMatchObject({ excludes: ["Entradas a monumentos", "Comida y bebida"], columns: 2 });
    expect(beforeYouGoView(f.whatToBring, f.requirements)).toEqual({ bring: ["Ropa cómoda", "Paraguas"], requirements: ["Caminata de 2 km por calles empedradas"] });
    // La lista ya convertida (Prisma) también cuenta.
    expect(freetourToFicha({ ...base(), row: { ...row, excludes: ["Propinas"] } }).excludes).toEqual(["Propinas"]);
  });
  it("REQ-10924: la política de cancelación del proveedor entra a «Condiciones» con una sola política (REQ-10655): en un tour de pago manda el plazo más estricto; sin plazo en el texto, 24 h (D3); un free tour sigue «gratis hasta el inicio»", () => {
    const paid = { ...base().row, priceValue: 25, priceCurrency: "EUR" };
    expect(freetourToFicha({ ...base(), row: { ...paid, cancellationPolicy: "Cancelación gratuita hasta 48 horas antes del tour." } }).cancellation).toEqual({ hours: 48, text: null });
    expect(freetourToFicha({ ...base(), row: { ...paid, cancellationPolicy: "Cancelación gratuita hasta 2 horas antes." } }).cancellation).toEqual({ hours: 24, text: null });
    expect(freetourToFicha({ ...base(), row: { ...paid, cancellationPolicy: "Se devuelve el importe salvo en caso de no presentarse." } }).cancellation).toEqual({ hours: 24, text: null });
    expect(freetourToFicha({ ...base(), row: { ...base().row, cancellationPolicy: "Cancelación gratuita hasta 48 horas antes del tour." } }).cancellation).toEqual({ hours: null, text: "Cancelación gratis hasta el inicio del tour." });
  });
  it("REQ-10924: los textos del proveedor no traen teléfonos ni correos al modelo (REQ-10540)", () => {
    const f = freetourToFicha({ ...base(), row: { ...base().row, whatToBring: "Ropa cómoda. Dudas al +44 7700 900000.", providerNotes: "Escríbenos a hola@ejemplo.com" } });
    expect(checkFicha(f).ok).toBe(true);
    expect(JSON.stringify(f)).not.toMatch(/7700 900000|hola@ejemplo\.com/);
    expect(f.whatToBring).toEqual(["Ropa cómoda."]);
  });
});

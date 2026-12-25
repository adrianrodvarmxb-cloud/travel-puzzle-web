// REQ-10778: adaptador de FREETOUR contra un fixture real (D1 de producción, 17-11-2026, datos públicos).
import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/freetour/tour-30042-edimburgo.json";
import { FREETOUR_FREE_CANCEL_TEXT, freeTourCancellation, freetourToFicha, type FreetourInput } from "./freetour";
import { checkFicha } from "../schemas/ficha";
import { beforeYouGoView, conditionsView } from "../lib/conditions-view";
import { includesView } from "../lib/practical-view";
import { cancellationSummary } from "../lib/cancellation";
import { bookingSteps } from "@/trips/lib/booking-steps";
import { visibleBlocks } from "../lib/blocks";

const ctx = { faq: 0, freetourFaqEnabled: false, milaEnabled: false, reviews: 0, crossSell: 0, others: 0 } as Parameters<typeof visibleBlocks>[1];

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
  it("REQ-11836: la edad mínima que escribe el guía sale en los datos clave, en cualquier idioma", () => {
    const f = freetourToFicha({ ...base(), lang: "en", textosEs: ["La visita no es apta para menores de 14 años (según normativa del memorial)"] });
    expect(checkFicha(f).ok).toBe(true);
    expect(f.facts.allowedAge).toEqual({ min: 14, max: null });
  });
  it("REQ-10921: un free tour lleva la guía de propina de hoy (título, cómo funciona, sugerido del destino y consejos), sin precio y sin nombrar a FREETOUR; un tour de pago no la lleva", () => {
    const f = freetourToFicha(base());
    expect(f.tipGuide).toMatchObject({ title: "¿Cómo funciona un free tour?", amountLabel: "Sugerido en este destino" });
    expect(f.tipGuide?.amount).toBeNull(); // «SCT» no tiene región en `tip-guide` (igual que hoy): sin sugerido
    const gb = freetourToFicha({ ...base(), country: { code: "GB", name: "Reino Unido" } });
    expect(gb.tipGuide?.amount).toContain("€10 a €15"); // GB → Europa
    expect(f.tipGuide?.tips.length).toBeGreaterThan(0);
    const texto = JSON.stringify(f.tipGuide).toLowerCase();
    expect(texto).not.toContain("freetour");
    expect(f.price).toBeNull();
    const en = freetourToFicha({ ...base(), lang: "en" });
    expect(en.tipGuide?.title).toBe("How does a free tour work?");
    const pago = freetourToFicha({ ...base(), row: { ...base().row, priceValue: 25, priceCurrency: "EUR" } });
    expect(pago.tipGuide).toBeNull();
    expect(checkFicha(f).ok).toBe(true);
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
  it("REQ-10924: «No incluye», «Antes de ir» (qué llevar y requisitos) y la política del proveedor llegan a los bloques 10, 13 y 14 cuando la fila los trae; sin dato, nada", () => {
    // Sin dato (el fixture real de un free tour): listas vacías y el bloque no sale, como hasta hoy.
    const vacio = freetourToFicha(base());
    expect(vacio.excludes).toEqual([]);
    expect(vacio.whatToBring).toEqual([]);
    expect(vacio.requirements).toEqual([]);
    expect(beforeYouGoView(vacio.whatToBring, vacio.requirements)).toBeNull();
    expect(includesView(vacio.includes, vacio.excludes).columns).toBe(1);

    // Con las columnas 0031/0032 llenas (las mismas que lee la plantilla vieja, `practicalInfo`), la nueva las muestra.
    const row = {
      ...base().row,
      excludes: JSON.stringify(["Entradas a monumentos", "Comida y bebida", ""]),
      whatToBring: "<p>Calzado cómodo</p><p>Ropa para lluvia</p>",
      physicalRequirements: "Caminata de 2 horas.\nNo apto para sillas de ruedas.",
    };
    const f = freetourToFicha({ ...base(), row });
    expect(checkFicha(f).ok).toBe(true);
    expect(f.excludes).toEqual(["Entradas a monumentos", "Comida y bebida"]);
    expect(includesView(f.includes, f.excludes).columns).toBe(2);
    expect(f.whatToBring).toEqual(["Calzado cómodo", "Ropa para lluvia"]);
    expect(f.requirements).toEqual(["Caminata de 2 horas.", "No apto para sillas de ruedas."]);
    expect(beforeYouGoView(f.whatToBring, f.requirements)).toEqual({ bring: ["Calzado cómodo", "Ropa para lluvia"], requirements: ["Caminata de 2 horas.", "No apto para sillas de ruedas."] });

    // Bloque 14: un tour de pago con texto de política del proveedor lleva el plazo más estricto (REQ-10655); un free tour
    // no cambia: sigue «gratis hasta el inicio» (REQ-10923).
    const pago = freetourToFicha({ ...base(), row: { ...row, priceValue: 25, priceCurrency: "EUR", cancellationPolicy: "Gratis hasta 48 horas antes" } });
    expect(pago.cancellation).toEqual({ hours: 48, text: null });
    const pagoTexto = freetourToFicha({ ...base(), row: { ...row, priceValue: 25, priceCurrency: "EUR", cancellationPolicy: "<p>No reembolsable en temporada alta.</p>" } });
    expect(pagoTexto.cancellation).toEqual({ hours: 24, text: "No reembolsable en temporada alta." });
    expect(conditionsView(pagoTexto.cancellation, "es", bookingSteps("es", { cardHold: false })).cancellation).toBe("Cancelación sin cargo hasta 24 h antes de la salida.");
    expect(freetourToFicha({ ...base(), row: { ...row, cancellationPolicy: "Gratis hasta 48 horas antes" } }).cancellation).toEqual({ hours: null, text: FREETOUR_FREE_CANCEL_TEXT.es });
  });
  it("REQ-11197: «En breve» sale del resumen del proveedor (antes oculto por REQ-570) y la descripción va en párrafos sin reescribir (C2)", () => {
    const f = freetourToFicha({ ...base(), translation: { ...base().translation, brief: "<p>Recorre el centro <b>a pie</b>.</p>" } });
    expect(f.brief).toBe("Recorre el centro a pie.");
    expect(freetourToFicha({ ...base(), translation: { ...base().translation, brief: null } }).brief).toBeNull();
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

// REQ-10974: marca blanca (REQ-10540) en los textos del proveedor que REQ-10924 trajo al adaptador, y la dificultad en los datos clave.
describe("REQ-10974: FREETOUR, los textos del proveedor pasan por la marca blanca y la dificultad llega a los datos clave", () => {
  it("REQ-10974: la frase con teléfono, correo o enlace se cae de «Qué llevar», requisitos, notas, «No incluye» y la política; el resto se queda", () => {
    const row = {
      ...base().row,
      priceValue: 25, priceCurrency: "EUR",
      whatToBring: "Ropa cómoda. Dudas al +44 7700 900000.",
      physicalRequirements: "<p>Caminata de 2 km</p><p>Más en www.ejemplo.com/tour</p>",
      providerNotes: "Escríbenos a hola@ejemplo.com\nLlega 10 minutos antes.",
      excludes: JSON.stringify(["Entradas", "Reserva en ejemplo.com"]),
      cancellationPolicy: "No reembolsable en temporada alta. Consulta al +34 600 123 456.",
    };
    const f = freetourToFicha({ ...base(), row });
    expect(checkFicha(f).ok).toBe(true);
    expect(JSON.stringify(f)).not.toMatch(/7700 900000|hola@ejemplo\.com|ejemplo\.com|600 123 456/);
    expect(f.whatToBring).toEqual(["Ropa cómoda."]);
    expect(f.requirements).toEqual(["Caminata de 2 km"]);
    expect(f.notes).toEqual(["Llega 10 minutos antes."]);
    expect(f.excludes).toEqual(["Entradas"]);
    expect(f.cancellation).toEqual({ hours: 24, text: "No reembolsable en temporada alta." });
    // Si solo queda contacto, no queda nada: el bloque no sale.
    // (REQ-10907: en un país con datos de visa el bloque sale por la visa; aquí se usa un país sin datos para aislar el caso.)
    const solo = freetourToFicha({ ...base(), country: { code: "ZZ", name: "" }, row: { ...base().row, whatToBring: "Llama al +44 7700 900000", physicalRequirements: null } });
    expect(solo.whatToBring).toEqual([]);
    expect(visibleBlocks(solo, ctx)).not.toContain("antes-de-ir");
  });
  it("REQ-10974: la dificultad de la fila (texto del proveedor) llega como nivel 1–5 a los datos clave, como en Tangol; sin dato, null", () => {
    expect(freetourToFicha({ ...base(), row: { ...base().row, difficulty: "Fácil" } }).facts.difficulty).toBe(1);
    expect(freetourToFicha({ ...base(), row: { ...base().row, physicalRequirements: "Trekking exigente de alta montaña" } }).facts.difficulty).not.toBeNull();
    expect(freetourToFicha(base()).facts.difficulty).toBeNull();
  });
});

// REQ-10925 (paridad con la plantilla vieja, REQ-10911): horario de salida en los datos clave («Hora de salida», REQ-10898).
describe("REQ-10925: horario de salida de FREETOUR en los datos clave", () => {
  const con = (rules: unknown): FreetourInput => { const i = base(); i.row = { ...i.row, availabilityRules: rules }; return i; };
  it("REQ-10925: los `startTime` de `availabilityRules.options` llegan a `facts.schedule` en HH:MM, sin repetidos y ordenados (como la plantilla vieja, REQ-10538)", () => {
    const f = freetourToFicha(con({ options: [{ startTime: "11:30", hoursCancelation: 0 }, { startTime: "9:00" }, { startTime: "11:30" }] }));
    expect(f.facts.schedule).toBe("09:00 · 11:30");
    expect(checkFicha(f).ok).toBe(true);
  });
  it("REQ-10925: las reglas llegan por SQL como texto JSON y también se leen; un horario inválido se ignora", () => {
    expect(freetourToFicha(con('{"options":[{"startTime":"10:00"},{"startTime":"25:99"},{"startTime":null}]}')).facts.schedule).toBe("10:00");
  });
  it("REQ-10925: sin reglas, sin opciones o con texto que no es JSON, el horario queda en null (nunca inventa)", () => {
    expect(freetourToFicha(base()).facts.schedule).toBeNull();
    expect(freetourToFicha(con(null)).facts.schedule).toBeNull();
    expect(freetourToFicha(con({ options: [] })).facts.schedule).toBeNull();
    expect(freetourToFicha(con("no es json")).facts.schedule).toBeNull();
  });
});

describe("REQ-11473: FREETOUR y Tangol muestran «Visa y requisitos» por país", () => {
  it("REQ-11473: la ficha de FREETOUR lleva los requisitos del país del tour con su fuente", () => {
    const f = freetourToFicha({ ...base(), country: { code: "ES", name: "España" } });
    expect((f.visa ?? [])[0]).toMatch(/visa/i);
    expect((f.visa ?? []).at(-1)).toMatch(/^Fuente: .*Consultado el 16 de diciembre de 2026/);
  });
});

describe("REQ-11573: título de la ficha de FREETOUR sin «gratuito»", () => {
  it("REQ-11573: «visita guiada gratuita» sale como «free tour» en el H1 de la ficha", () => {
    const b = base();
    const f = freetourToFicha({ ...b, translation: { ...b.translation, title: "Descubre Tallin: visita guiada gratuita por el casco antiguo" } });
    expect(f.title).toBe("Descubre Tallin: free tour por el casco antiguo");
  });
});

describe("REQ-11899: descripciones de FREETOUR sin rehacer (PO, 23-12-2026)", () => {
  it("REQ-11899: un tour con texto propio guardado muestra el del proveedor", () => {
    const f = freetourToFicha({ ...base(), row: { ...base().row, externalId: 4032 } });
    expect(f.descriptionHtml).toBeTruthy();
    expect(f.descriptionHtml).not.toContain("Sachsenhausen");
  });
});

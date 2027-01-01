// REQ-10779: adaptador de viajes de agencia y Big Bus contra un fixture real (D1 de producción, 17-11-2026, datos públicos).
import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";
import { tripToFicha, type TripInput } from "./trip";
import { keyFactsRows } from "../lib/key-facts";
import { checkFicha } from "../schemas/ficha";

const base = (): TripInput => ({
  row: fixture as unknown as TripInput["row"],
  texts: { title: fixture.titleEs, summary: fixture.summaryEs, description: fixture.descriptionEs },
  gallery: fixture.images.map((im) => ({ url: `https://travelpuzzle.com.mx/img/${im.key}`, alt: im.alt })),
  city: { slug: "kuala-lumpur", name: "Kuala Lumpur" },
  country: { code: "MY", name: "Malasia" },
  lang: "es",
  taxonomy: { tipo: { slug: "circuito", label: "Circuito" }, temas: [{ slug: "cultura", label: "Cultura" }], atributos: [] },
  format: "circuito",
  map: { kind: "exact", lat: 2.7456, lng: 101.7072, directions: true },
  agencyName: fixture.agencyName,
});

describe("REQ-10779: viaje de agencia → modelo de la ficha", () => {
  it("REQ-10915: los tramos de reembolso del viaje llegan a la ficha con el colchón del acuerdo; con el «sin cargo» en la misma tabla, y donde depende de la reserva no salen", () => {
    const con = (tiers: { daysBefore: number; refundPct: number }[], row = {}, lang: "es" | "en" = "es") => tripToFicha({ ...base(), lang, row: { ...base().row, cancellation: { type: "custom", tiers }, ...row } }).cancellation;
    const FCH = [{ daysBefore: 46, refundPct: 100 }, { daysBefore: 30, refundPct: 90 }, { daysBefore: 3, refundPct: 50 }, { daysBefore: 0, refundPct: 0 }];
    expect(con(FCH, { agencyId: "ag-fch" })).toEqual({ hours: 46 * 24, text: null, excepcion: expect.stringContaining("pago anticipado") /* REQ-12393 */, tiers: [{ plazo: "46 días antes o más", reembolso: "100 %" }, { plazo: "De 45 a 30 días antes", reembolso: "90 %" }, { plazo: "De 29 a 3 días antes", reembolso: "50 %" }, { plazo: "Menos de 3 días antes", reembolso: "Sin reembolso" }] });
    expect(con(FCH, { agencyId: "ag-exe" }, "en")).toEqual({ hours: 47 * 24, text: null, tiers: [{ plazo: "47 days before or more", reembolso: "100%" }, { plazo: "46 to 31 days before", reembolso: "90%" }, { plazo: "30 to 4 days before", reembolso: "50%" }, { plazo: "Less than 4 days before", reembolso: "No refund" }] });
    expect(con(FCH, { agencyId: "ag-fch", id: "fch-fch-l01" })).not.toHaveProperty("tiers");
    expect(tripToFicha({ ...base(), row: { ...base().row, cancellation: { type: "none", tiers: [] } } }).cancellation).not.toHaveProperty("tiers");
  });
  it("REQ-10779: el fixture real pasa el esquema con código Travel Puzzle, itinerario por día, destacados, opciones y precio desde", () => {
    const f = tripToFicha(base());
    expect(checkFicha(f).ok).toBe(true);
    expect(f).toMatchObject({ provider: "propios", code: "TAS-MY-C07-001", externalRef: "TAS-MY-C07-001", section: "experiencias", title: "Malasia Esencial: Kuala Lumpur, Penang y selva de Belum", rating: null, operator: "Turismo Asiático" });
    expect(f.itinerary).toHaveLength(2);
    expect(f.itinerary[0]).toEqual({ day: 1, title: "Día 1 (miércoles) · Llegada a Kuala Lumpur", text: expect.stringContaining("Llegada al aeropuerto") });
    expect(f.highlights).toHaveLength(5);
    expect(f.options.map((o) => [o.id, o.price?.amount])).toEqual([["h4", 1836], ["h5", 2352]]);
    expect(f.price).toEqual({ amount: 1836, currency: "USD", per: "person" });
    expect(f.facts).toMatchObject({ durationMinutes: 7 * 1440, languages: ["es"], difficulty: 2, ages: null }); // REQ-11166: sin tarifa de niño del proveedor no se dice edad (el 3–11 era el valor por omisión del esquema)
    expect(f.gallery[0].alt).toBe("Plantaciones de té de Cameron Highlands");
    expect(f.meeting).toMatchObject({ kind: "exact", title: expect.stringContaining("Aeropuerto Internacional de Kuala Lumpur") });
    expect(f.booking).toEqual({ mode: "request", chargedBy: "travelpuzzle", leadHours: 744 });
    expect(f.notes[0]).toMatch(/^Salidas regulares/);
  });
  it("REQ-12402: con texto propio, los programas que el tarifario garantiza desde 4 en algunas fechas no afirman «desde 2» a secas (6 idiomas)", () => {
    const de = (code: string, lang: TripInput["lang"]) => tripToFicha({ ...base(), lang, row: { ...base().row, code } }).descriptionHtml!;
    const extra = { es: "(desde 4 en algunos", en: "(from 4 on some", pt: "(a partir de 4 em", fr: "(à partir de 4 certains", de: "ab 4)", it: "(da 4 in alcuni" } as const;
    // Los ocho con texto propio publicado.
    for (const c of ["C10-001", "C08-002", "C10-003", "C04-004", "C10-005", "C06-009", "C09-033", "C10-040"]) {
      for (const lang of Object.keys(extra) as (keyof typeof extra)[]) expect(de(`FCH-CN-${c}`, lang).split(extra[lang]), `${c} ${lang}`).toHaveLength(2);
    }
    expect(de("FCH-CN-C10-001", "es")).toContain("a partir de 2 viajeros (desde 4 en algunos días y fechas de salida).");
  });
  it("REQ-11836: si el operador confirma la edad de niño al reservar (Big Bus Londres y Mascate), no se dice un rango", () => {
    const r = base().row;
    const options = [{ id: "A", name: "24 h", adult: 40, child: 30, childAgeMin: 3, childAgeMax: 11 }];
    expect(tripToFicha({ ...base(), row: { ...r, options, priceNote: "Precio por persona, desde." } }).facts.ages).toEqual({ childFrom: 3, childTo: 11 });
    expect(tripToFicha({ ...base(), row: { ...r, options, priceNote: "Precio por persona, desde. Edad de niño: se confirma al reservar." } }).facts.ages).toBeNull();
  });
  it("REQ-10779: una sola cancelación (decisión 34): sin tramo con reembolso íntegro queda «parcial»; estándar = 24 h; con 100 % a N días, N×24 h", () => {
    expect(tripToFicha(base()).cancellation).toEqual({ hours: null, text: "Reembolso parcial según anticipación", tiers: [{ plazo: "47 días antes o más", reembolso: "85 %" }, { plazo: "De 46 a 31 días antes", reembolso: "70 %" }, { plazo: "De 30 a 16 días antes", reembolso: "30 %" }, { plazo: "Menos de 16 días antes", reembolso: "Sin reembolso" }] }); // REQ-10890, REQ-10915
    expect(tripToFicha({ ...base(), row: { ...base().row, cancellation: { type: "standard", tiers: [] } } }).cancellation).toEqual({ hours: 24, text: null });
    expect(tripToFicha({ ...base(), row: { ...base().row, cancellation: { type: "custom", tiers: [{ daysBefore: 10, refundPct: 100 }, { daysBefore: 0, refundPct: 0 }] } } }).cancellation).toEqual({ hours: 264, text: null, tiers: [{ plazo: "11 días antes o más", reembolso: "100 %" }, { plazo: "Menos de 11 días antes", reembolso: "Sin reembolso" }] }); // REQ-11465: Turismo Asiático (fixture) suma el colchón de 24 h de su acuerdo
    expect(tripToFicha({ ...base(), row: { ...base().row, cancellation: null } }).cancellation).toBeNull();
  });
  it("REQ-10779: Big Bus y todo traslado caen en la sección Traslados (decisión 1); compra directa = purchase", () => {
    const f = tripToFicha({ ...base(), format: "transporte", row: { ...base().row, purchaseMode: "buy", agencyId: "ag-bbt" }, agencyName: "Big Bus Tours" });
    expect(f.section).toBe("traslados");
    expect(f.booking.mode).toBe("purchase");
    expect(f.operator).toBe("Big Bus Tours");
    expect(tripToFicha({ ...base(), format: "traslado" }).section).toBe("traslados");
  });
  it("REQ-10779: con una sola opción no hay bloque de opciones; sin punto, «none»; nada inventado", () => {
    const f = tripToFicha({ ...base(), map: null, row: { ...base().row, options: [{ id: "h4", name: "Única", adult: 100 }], meetingPoints: [], priceFrom: null, difficultyLevel: 9 } });
    expect(f.options).toEqual([]);
    expect(f.meeting).toEqual({ kind: "none", title: null });
    expect(f.price).toBeNull();
    expect(f.facts.difficulty).toBeNull();
    expect(checkFicha(f).ok).toBe(true);
  });
});

describe("REQ-10890: la cancelación de un viaje sale con su texto real, nunca la clave interna", () => {
  it("REQ-10890: «none» → «No reembolsable» (es) / «Non-refundable» (en); «partial» → texto de reembolso parcial; sin política, null", () => {
    const none = { ...base(), row: { ...base().row, cancellation: { type: "none", tiers: [] } } };
    expect(tripToFicha(none).cancellation).toEqual({ hours: null, text: "No reembolsable" });
    expect(tripToFicha({ ...none, lang: "en" }).cancellation).toEqual({ hours: null, text: "Non-refundable" });
    expect(tripToFicha({ ...base(), lang: "en" }).cancellation).toEqual({ hours: null, text: "Partial refund depending on notice", tiers: [{ plazo: "47 days before or more", reembolso: "85%" }, { plazo: "46 to 31 days before", reembolso: "70%" }, { plazo: "30 to 16 days before", reembolso: "30%" }, { plazo: "Less than 16 days before", reembolso: "No refund" }] });
    expect(tripToFicha({ ...base(), row: { ...base().row, cancellation: null } }).cancellation).toBeNull();
    for (const f of [tripToFicha(none), tripToFicha(base())]) expect(f.cancellation?.text).not.toMatch(/^(none|partial)$/);
  });
});

describe("REQ-10898: hora de salida y mínimo de personas del viaje llegan a los datos clave", () => {
  it("REQ-10935: máximo de `maxPax`; el grupo solo se dice si alguna opción es privada («group» es el valor por omisión)", () => {
    const opt = (mode: string, id: string) => ({ id, name: id, mode, adult: 100 });
    const facts = (row: object) => tripToFicha({ ...base(), row: { ...base().row, ...row } }).facts;
    expect(facts({ maxPax: 15, options: [opt("private", "a")] })).toMatchObject({ maxPax: 15, group: "private" });
    expect(facts({ options: [opt("private", "a"), opt("group", "b")] }).group).toBe("mixed");
    expect(facts({ maxPax: null, options: [opt("group", "a")] })).toMatchObject({ maxPax: null, group: null });
  });
  it("REQ-10898: la hora sale de «Salida … a las HH:MM» de la información importante y el mínimo de `minPax`; sin dato, null", () => {
    const row = { ...base().row, importantInfo: "Salida diaria a las 08:45 desde el mostrador de tours; se confirma con un mínimo de 4 personas.", minPax: 4 };
    const f = tripToFicha({ ...base(), row });
    expect(f.facts.schedule).toBe("08:45");
    expect(f.facts.minPax).toBe(4);
    const sin = tripToFicha({ ...base(), row: { ...base().row, importantInfo: "Lleva pasaporte.", minPax: null } });
    expect(sin.facts.schedule).toBeNull();
    expect(sin.facts.minPax).toBeNull();
  });
});

// REQ-11086 · Homologación del pedido C3 (PO, 5-12-2026: «debe quedar totalmente homologado»): el punto de encuentro de
// un viaje de agencia con turnos o temporadas sale como lista por temporada, igual que Tangol. Caso sintético realista
// (D1 agotado el 5-12; en `imports/` ninguna agencia trae hoy turnos en el punto de encuentro).
import { meetingView } from "../lib/practical-view";
describe("REQ-11086: punto de encuentro por temporada en viajes de agencia", () => {
  it("REQ-11086: instrucciones con temporadas → grupos; sin cambiar el texto del proveedor", () => {
    const row = { ...base().row, meetingPoints: [{ name: "Muelle turístico de Ushuaia", instructions: "Abril a Septiembre:<br>Turno AM: 09:00 hs<br>Turno PM: 15:00 hs<br><br>Octubre a Marzo:<br>Turno AM: 09:30 hs<br>Turno PM: 15:30 hs" }] };
    const f = tripToFicha({ ...base(), row });
    const v = meetingView(f.meeting, f.meetingText ?? null);
    expect(v?.groups).toEqual([
      { heading: null, items: ["Muelle turístico de Ushuaia"] },
      { heading: "Abril a Septiembre", items: ["Turno AM: 09:00 hs", "Turno PM: 15:00 hs"] },
      { heading: "Octubre a Marzo", items: ["Turno AM: 09:30 hs", "Turno PM: 15:30 hs"] },
    ]);
    expect(checkFicha(f).ok).toBe(true);
  });
  it("REQ-11086: un punto de una sola línea sigue como hoy (sin grupos)", () => {
    const row = { ...base().row, meetingPoints: [{ name: "Lobby del hotel", instructions: "" }] };
    const f = tripToFicha({ ...base(), row });
    expect(meetingView(f.meeting, f.meetingText ?? null)?.groups).toBeUndefined();
    expect(f.meeting.title).toBe("Lobby del hotel");
  });

  it("REQ-11169: los extras del viaje llegan como adicionales, con el nombre ya traducido; sin extras, ninguno", () => {
    const row = { ...base().row, currency: "USD", extras: [{ id: "acro", kind: "optional", name: "Espectáculo de acrobacia", price: 60, perPerson: true }] };
    const f = tripToFicha({ ...base(), row, texts: { ...base().texts, extras: [{ name: "Acrobatics show", condition: "" }] } });
    expect(f.addons).toEqual([{ id: "acro", kind: "optional", name: "Acrobatics show", price: { amount: 60, currency: "USD", per: "person" }, season: null, note: null }]);
    expect(tripToFicha({ ...base(), row: { ...base().row, extras: [] } }).addons).toEqual([]);
  });
});


// REQ-10598: la temporada sale del calendario del viaje y solo si es de temporada (opción B del PO, 16-12-2026).
describe("REQ-10598: temporada del viaje en Datos clave", () => {
  it("REQ-10598: vigencia de marzo a septiembre → «De marzo a septiembre»; todo el año o sin ventana → sin fila", () => {
    const av = { weekdays: [1], closedDates: [], seasons: [], validFrom: "2027-03-22", validTo: "2027-09-13" };
    const temporada = tripToFicha({ ...base(), row: { ...base().row, availability: av }, today: "2026-12-16" });
    expect(temporada.facts.season).toBe("De marzo a septiembre");
    expect(checkFicha(temporada).ok).toBe(true);
    expect(tripToFicha({ ...base(), row: { ...base().row, availability: { weekdays: [0, 1, 2, 3, 4, 5, 6], closedDates: [], seasons: [] } }, today: "2026-12-16" }).facts.season).toBeNull();
    // Con vigencia, la ventana sale de la vigencia; sin vigencia y sin hoy, no hay ventana: sin fila.
    expect(tripToFicha({ ...base(), row: { ...base().row, availability: av } }).facts.season).toBe("De marzo a septiembre");
    expect(tripToFicha({ ...base(), row: { ...base().row, availability: { weekdays: [0], closedDates: ["2027-01-03"], seasons: [] } } }).facts.season).toBeNull();
  });
});

describe("ficha de viaje: cupo máximo y pagos en destino", () => {
  it("REQ-10916: el cupo máximo del viaje sale en los datos clave; sin dato, nada", () => {
    expect(keyFactsRows(tripToFicha({ ...base(), row: { ...base().row, maxPax: 9 } }).facts, "es")).toContainEqual({ id: "maximo", label: "Máximo de personas", value: "9 personas" });
    expect(keyFactsRows(tripToFicha({ ...base(), row: { ...base().row, maxPax: null } }).facts, "es").map((r) => r.id)).not.toContain("maximo");
  });
  it("REQ-10917: «Se paga en destino» sale en «No incluye» con su monto, y no se vende como adicional", () => {
    const extras = [{ kind: "pay-on-site", name: "Impuesto de muelle", price: 8 }, { kind: "pay-on-site", name: "Propinas", price: 0 }, { kind: "optional", name: "Cena", price: 30 }];
    const f = tripToFicha({ ...base(), row: { ...base().row, extras, excludes: ["Vuelos"] } });
    expect(f.excludes).toEqual(["Vuelos", "Se paga en destino: Impuesto de muelle (USD 8)", "Se paga en destino: Propinas"]);
    expect(f.addons?.map((a) => a.name)).toEqual(["Cena"]);
    expect(checkFicha(f).ok).toBe(true);
  });
});

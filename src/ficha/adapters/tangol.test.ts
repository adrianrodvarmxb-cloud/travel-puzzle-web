// REQ-10777: adaptador de Tangol contra un fixture real (D1 de producción, 17-11-2026, datos públicos).
import { providerPriceText } from "../lib/readers/common";
import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/tangol/tour-43-glaciar-perito-moreno.json";
import { tangolToFicha, type TangolInput } from "./tangol";
import { keyFactsRows } from "../lib/key-facts";
import { faqFor } from "../lib/faq";
import { optionCards } from "../lib/practical-view";
import { checkFicha } from "../schemas/ficha";

const base = (): TangolInput => ({
  row: fixture as unknown as TangolInput["row"],
  translation: fixture.translation,
  city: { slug: fixture.city.slug, name: fixture.city.name },
  country: fixture.country,
  lang: "es",
  taxonomy: { tipo: { slug: "excursion-de-un-dia", label: "Excursión de un día" }, temas: [{ slug: "naturaleza", label: "Naturaleza" }], atributos: [] },
  map: null,
});

describe("REQ-10777: Tangol → modelo de la ficha", () => {

describe("REQ-10995 (pedido de ficha D1): el título de Tangol se normaliza sin reescribirlo", () => {
  it("REQ-10995: «Navegacion Canal Beagle E Isla De Los Lobos» sale «Navegación Canal Beagle e Isla de los Lobos» (también en <title>, que lee el mismo campo)", () => {
    const f = tangolToFicha({ ...base(), translation: { ...base().translation, title: "Navegacion Canal Beagle E Isla De Los Lobos" } });
    expect(f.title).toBe("Navegación Canal Beagle e Isla de los Lobos");
    expect(f.options.every((o) => !o.name.startsWith("Navegacion "))).toBe(true);
  });
});
  it("REQ-10777: el fixture real pasa el esquema y llena los bloques con dato; sin dato queda null o vacío (nunca N/D)", () => {
    const f = tangolToFicha(base());
    expect(checkFicha(f).ok).toBe(true);
    expect(f).toMatchObject({ provider: "tangol", externalRef: "43", slug: "glaciar-perito-moreno", section: "experiencias", title: "Glaciar Perito Moreno" });
    expect(f.gallery).toHaveLength(6);
    // REQ-11065 (pedido de ficha M1): la hora de salida de los datos clave va en orden (antes «09:00 · 07:15»; en Ushuaia «09:00 · 10:00 · 15:00 · 14:00»).
    expect(f.facts).toMatchObject({ durationMinutes: 480, schedule: "07:15 · 09:00", languages: ["es", "en"], difficulty: 1, ages: { childFrom: 3, childTo: 9 }, season: null });
    expect(f.includes).toEqual(["Servicio de transporte.", "Guías Español/Inglés.", "Opcional: Navegación frente al Glaciar Perito Moreno."]);
    expect(f.excludes).toHaveLength(4);
    expect(f.whatToBring).toEqual(["Cámara de fotos.", "Ropa de abrigo.", "Lentes de sol.", "Dinero para gastos personales."]);
    expect(f.requirements).toEqual(["Esfuerzo físico: bajo"]); // REQ-10996 (pedido de ficha D4)
    expect(f.notes[0]).toMatch(/^El pick up/); // REQ-10996 (D4): sin la marca «*» del proveedor
    expect(f.price).toEqual({ amount: 98, currency: "USD", per: "person" });
    expect(f.options.map((o) => o.id)).toEqual(["38", "53673"]);
    expect(f.highlights).toEqual([]); expect(f.itinerary).toEqual([]); expect(f.brief).toMatch(/^La excursión al Glaciar/);
    const delProveedor = tangolToFicha({ ...base(), row: { ...base().row, externalId: 999999 } }).descriptionHtml; // REQ-11744: sin texto propio
    expect(delProveedor).toContain("<strong>Parque Nacional Los Glaciares.</strong>");
    expect(delProveedor).not.toMatch(/style=/);
  });
  it("REQ-10777: decisiones firmadas: nota de Tangol oculta (18), operador discreto (38), cancelación única la más estricta (34)", () => {
    const f = tangolToFicha(base());
    expect(f.rating).toBeNull();
    expect(f.operator).toBe("Tangol Tours");
    expect(f.cancellation).toEqual({ hours: 48, text: null }); // 48 h de la opción 38 gana a «Gratis Hasta 24hs Antes»
    expect(f.booking).toEqual({ mode: "request", chargedBy: "travelpuzzle", leadHours: 24 });
  });
  it("REQ-10777: el punto de encuentro sigue la vista del mapa que llega por parámetro; sin ella, «none» con el título limpio", () => {
    expect(tangolToFicha(base()).meeting).toEqual({ kind: "none", title: "Hoteles céntricos de El Calafate Abril a Septiembre: Pick up a partir de las 09.00 hs. Octubre a Marzo: Pick up a partir de las 07.15 hs." });
    expect(tangolToFicha({ ...base(), map: { kind: "zone", lat: -50.34, lng: -72.26, radiusM: 1500, directions: false } }).meeting).toMatchObject({ kind: "zone", radiusM: 1500 });
    expect(tangolToFicha({ ...base(), map: { kind: "exact", lat: -50.34, lng: -72.26, directions: true } }).meeting).toMatchObject({ kind: "exact", lat: -50.34 });
  });
  it("REQ-10777: marca blanca: ningún teléfono ni correo del proveedor entra al modelo, aunque la fila los traiga", () => {
    const f = tangolToFicha({ ...base(), row: { ...base().row, providerPhone: "+54 11 5555", providerEmail: "x@tangol.com" } as never });
    expect(checkFicha(f).ok).toBe(true);
    expect(JSON.stringify(f)).not.toMatch(/5555|@tangol\.com/); // las fotos sí viven en www.tangol.com
  });
  it("REQ-10777: con una sola opción no hay bloque de opciones; sin reglas, sin horario ni plazo", () => {
    const f = tangolToFicha({ ...base(), row: { ...base().row, availabilityRules: { options: [{ code: "1", startTime: "10:00" }] } } });
    expect(f.options).toEqual([]);
    expect(f.facts.schedule).toBe("10:00");
    const g = tangolToFicha({ ...base(), row: { ...base().row, availabilityRules: null, cancellationPolicy: null } });
    expect(g.facts.schedule).toBeNull(); expect(g.booking.leadHours).toBeNull(); expect(g.cancellation).toBeNull();
  });
});

describe("REQ-11173: entradas a partidos de Tangol en la plantilla de Tangol, con asesor y sin reserva en línea", () => {
  const partido = (): TangolInput => ({ ...base(), row: { ...base().row, providerId: "tangol-partidos" } as TangolInput["row"] });
  it("REQ-11173: el partido se aparta con un asesor (G4: MakeBooking sigue con el error 07) y nunca va por la API de Tangol", () => {
    const f = tangolToFicha(partido());
    expect(checkFicha(f).ok).toBe(true);
    expect(f.provider).toBe("tangol-partidos");
    expect(f.providerId).toBe("tangol-partidos");
    expect(f.booking).toMatchObject({ mode: "advisor", chargedBy: "none" });
  });
  it("REQ-11173: un tour de Tangol sigue igual (solicitud que cobra Travel Puzzle)", () => {
    const f = tangolToFicha(base());
    expect(f.provider).toBe("tangol");
    expect(f.booking).toMatchObject({ mode: "request", chargedBy: "travelpuzzle" });
  });
});

describe("REQ-11434: la temporada de Tangol sale en Datos clave desde seasonMonths (0047)", () => {
  it("REQ-11434: meses de invierno → «De julio a septiembre»; 12 meses → null (REQ-10598, sin «Todo el año»); sin meses, null", () => {
    const con = (seasonMonths: number[] | null, lang: TangolInput["lang"] = "es") => tangolToFicha({ ...base(), lang, row: { ...base().row, seasonMonths } }).facts.season;
    expect(con([7, 8, 9])).toBe("De julio a septiembre");
    expect(con([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBeNull(); // REQ-10598: decisión del PO 16-12, sin «Todo el año»
    expect(con([1, 2, 3, 11, 12], "en")).toBe("November to March");
    expect(con(null)).toBeNull();
    expect(checkFicha(tangolToFicha({ ...base(), row: { ...base().row, seasonMonths: [7, 8, 9] } })).ok).toBe(true);
  });
});

describe("REQ-11473: Tangol muestra «Visa y requisitos» por país", () => {
  it("REQ-11473: Argentina con fuente y aviso; en inglés, en inglés", () => {
    const es = tangolToFicha({ ...base(), country: { code: "AR", name: "Argentina" }, lang: "es" });
    expect((es.visa ?? [])[0]).toMatch(/mexicanas/);
    expect((es.visa ?? []).at(-1)).toMatch(/verifícalos con la embajada/);
    const en = tangolToFicha({ ...base(), country: { code: "AR", name: "Argentina" }, lang: "en" });
    expect((en.visa ?? []).at(-1)).toMatch(/^Source: /);
  });
});

describe("descripción propia", () => {
  it("REQ-11744: un tour con texto propio lo muestra; otro conserva la del proveedor", () => {
    expect(tangolToFicha(base()).descriptionHtml).toContain("Lo que más destacan los viajeros");
    const otro = { ...base(), row: { ...base().row, externalId: 999999 }, translation: { ...base().translation, description: "<p>Texto del proveedor</p>" } };
    expect(tangolToFicha(otro).descriptionHtml).toContain("Texto del proveedor");
  });

  it("REQ-11835: la nota del proveedor manda en la ficha, en el idioma del visitante; sin nota, nunca menos de 24 h", () => {
    const con = (externalId: number, lang: "es" | "it", horas: number) => {
      const b = base();
      return tangolToFicha({ ...b, lang, row: { ...b.row, externalId, cancellationPolicy: null, availabilityRules: { options: [{ code: "1", hoursCancelation: horas }] } } }).cancellation;
    };
    expect(con(48, "es", 99)!.hours).toBeNull();
    expect(con(48, "es", 99)!.text).not.toMatch(/gratis|gratuita|sin cargo/i);
    expect(con(1679, "es", 48)).toMatchObject({ hours: 360, tiers: [{ plazo: "15 días antes o más", reembolso: "100 %" }, { plazo: "De 14 a 7 días antes", reembolso: "50 %" }, { plazo: "Menos de 7 días antes", reembolso: "Sin reembolso" }] });
    expect(con(1679, "it", 48)!.tiers![0].plazo).toBe("15 giorni prima o più");
    expect(con(1, "es", 0)).toEqual({ hours: 24, text: null });
  });
});

describe("REQ-11775: la ficha no contradice la edad que el proveedor permite", () => {
  it("REQ-11775: Big Ice (18 a 50 años con tarifa de niño de 3 a 9) sale con su edad permitida y sin edad de niño, en cualquier idioma", () => {
    for (const lang of ["es", "en"] as const) {
      const f = tangolToFicha({ ...base(), lang, row: { ...base().row, physicalRequirements: "- Solo apta para personas entre 18 y 50 años" } });
      expect(checkFicha(f).ok).toBe(true);
      expect(f.facts).toMatchObject({ ages: null, allowedAge: { min: 18, max: 50 } });
      const filas = keyFactsRows(f.facts, lang).map((r) => r.id);
      expect(filas).toContain("permitida");
      expect(filas).not.toContain("edades");
      expect(faqFor(f).find((q) => q.id === "ninos")?.a).toBe(lang === "es" ? "No. Edad permitida: 18 a 50 años." : "No. Age allowed: 18 to 50 years.");
    }
  });
  it("REQ-11775: si el límite solo está en la descripción en español, también vale", () => {
    expect(tangolToFicha({ ...base(), lang: "en", textosEs: ["<p>Edad mínima: 14 años</p>"] }).facts).toMatchObject({ ages: null, allowedAge: { min: 14, max: null } });
    expect(tangolToFicha(base()).facts.allowedAge).toBeUndefined();
  });
  it("REQ-11836: el 99 que manda Tangol no es una edad de niño: no se dice «3 a 99 años»", () => {
    const con = (childAgeTo: number) => tangolToFicha({ ...base(), row: { ...base().row, childAgeFrom: 3, childAgeTo, physicalRequirements: null, difficulty: null, providerNotes: null } }).facts.ages;
    expect(con(99)).toBeNull();
    expect(con(18)).toMatchObject({ childFrom: 3, childTo: 18 });
  });
});

describe("REQ-12334: precio por grupo de Tangol", () => {
  it("REQ-12334: un tour con tarifa de grupo dice «por grupo» y se reserva en línea", () => {
    const b = base();
    const f = tangolToFicha({ ...b, row: { ...b.row, externalId: 9974 } });
    expect(f.price).toMatchObject({ per: "group", upTo: 7 });
    expect(providerPriceText(f.price, "es")).toContain("en total, de 1 a 7 personas");
    expect(f.booking).toMatchObject({ mode: "request", chargedBy: "travelpuzzle" });
  });
  it("REQ-12348: todas sus opciones dicen «en total»; el cupo solo va en la del precio de la ficha", () => {
    const b = base();
    const rec = (code: string, rackAdult: number) => ({ code, description: null, startTime: null, currency: "USD", rackAdult, transferIncluded: null });
    const con = (externalId: number) => tangolToFicha({ ...b, row: { ...b.row, externalId }, optionRecords: [rec("38", 98), rec("53673", 150)] });
    const f = con(9974);
    expect(f.options.map((o) => [o.price?.amount, o.price?.per, o.price?.upTo])).toEqual([[98, "group", 7], [150, "total", undefined]]);
    const tarjetas = optionCards(f.options, "es", { localCurrency: true });
    expect(tarjetas[0].priceLabel).toContain("en total, de 1 a 7 personas");
    expect(tarjetas[0].localUrl).toContain("per=group&lang=es&upTo=7");
    expect(tarjetas[1].priceLabel).toMatch(/en total$/);
    expect(JSON.stringify(tarjetas)).not.toMatch(/por (persona|grupo)/);
    expect(con(43).options.every((o) => o.price?.per === "person")).toBe(true);
  });
});

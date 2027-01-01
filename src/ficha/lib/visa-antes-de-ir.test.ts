// REQ-10907: «Visa y requisitos» del viaje en el bloque 13 «Antes de ir» de la ficha única (paridad con la plantilla vieja).
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fixture from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";
import { tripToFicha, type TripInput } from "../adapters/trip";
import { checkFicha } from "../schemas/ficha";
import { blocksFor } from "./blocks";
import { fichaEjemplo } from "./fixtures";
import { beforeYouGoView, conditionsText } from "./conditions-view";
import { fichaViews } from "./page-views";
import { tripFichaInput } from "./trip-input";
import { AntesDeIrBlock } from "@/components/ficha/blocks/AntesDeIrBlock";

/** REQ-11565: el texto propio va igual, más la frase de pasaporte mexicano. */
const MX = expect.stringMatching(/pasaporte mexicano/);
const VISA = "Mexicanos: sin visa hasta 90 días.\nPasaporte con 6 meses de vigencia.";
const base = (row: Partial<TripInput["row"]> = {}, visaInfo?: string | null): TripInput => ({
  row: { ...(fixture as unknown as TripInput["row"]), ...row },
  texts: { title: fixture.titleEs, summary: fixture.summaryEs, description: fixture.descriptionEs },
  gallery: [], city: { slug: "kuala-lumpur", name: "Kuala Lumpur" }, country: { code: "MY", name: "Malasia" }, lang: "es",
  taxonomy: { tipo: null, temas: [], atributos: [] }, format: "circuito", map: null, agencyName: null,
  ...(visaInfo !== undefined ? { visaInfo } : {}),
});
const T13 = { heading: conditionsText("antesDeIr", "es"), bring: conditionsText("queLlevar", "es"), requirements: conditionsText("requisitos", "es"), visa: conditionsText("visa", "es") };
const ctx = { faq: 0, reviews: 0, crossSell: 0, others: 0, milaEnabled: false, freetourFaqEnabled: false };

describe("REQ-10907: «Visa y requisitos» en el bloque 13", () => {
  it("REQ-10907: el adaptador de viajes pasa `visaInfo` al modelo, renglón por renglón y sin cambiar el texto; sin dato, []", () => {
    const f = tripToFicha(base({}, VISA));
    expect(f.visa).toEqual(["Mexicanos: sin visa hasta 90 días.", "Pasaporte con 6 meses de vigencia.", MX]);
    expect(checkFicha(f).ok).toBe(true);
    expect(tripToFicha(base({ visaInfo: "Sin visa." } as never)).visa).toEqual(["Sin visa.", MX]);
    // Petición del PO (16-12-2026): sin texto del gestor ya no queda vacío, sale por país; solo un país sin datos da [].
    expect(tripToFicha({ ...base({ visaInfo: "" } as never), country: { code: "ZZ", name: "" } }).visa).toEqual([]);
    expect(tripToFicha(base({ visaInfo: "Sin visa." } as never, "  ")).visa).toEqual(["Sin visa.", MX]);
  });

  it("REQ-10907: la entrada del adaptador toma `visaInfo` de las traducciones con respaldo en español", () => {
    const trip = { ...(fixture as never as Record<string, unknown>), visaInfo: "Sin visa hasta 90 días.", cities: ["Kuala Lumpur"], countries: ["MY"], images: [], meetingPoints: [], extras: [] };
    const tr = { en: { visaInfo: { text: "No visa needed up to 90 days." } } };
    const o = { env: {} as never, siteUrl: "https://travelpuzzle.com.mx" };
    expect(tripFichaInput({ trip: trip as never, translations: tr as never, agencyName: null }, { ...o, lang: "en" }).visaInfo).toBe("No visa needed up to 90 days.");
    expect(tripFichaInput({ trip: trip as never, translations: tr as never, agencyName: null }, { ...o, lang: "es" }).visaInfo).toBe("Sin visa hasta 90 días.");
  });

  it("REQ-10907: la vista del bloque 13 suma la sección solo con dato; sin visa queda igual que hoy", () => {
    expect(beforeYouGoView([], [], ["Sin visa.", "Sin visa.", " "])).toEqual({ bring: [], requirements: [], visa: ["Sin visa."] });
    expect(beforeYouGoView(["Agua"], [])).toEqual({ bring: ["Agua"], requirements: [] });
    expect(beforeYouGoView([], [], [])).toBeNull();
    expect(conditionsText("visa", "es")).toBe("Visa y requisitos");
    expect(conditionsText("visa", "en")).toBe("Visa & requirements");
  });

  it("REQ-10907: el bloque pinta «Visa y requisitos» con el texto tal cual; sin dato no la pinta", () => {
    const con = renderToStaticMarkup(createElement(AntesDeIrBlock, { view: beforeYouGoView(["Agua"], [], ["Mexicanos: sin visa hasta 90 días."]), text: T13 }));
    expect(con).toContain('data-lista="visa"');
    expect(con).toContain("Visa y requisitos");
    expect(con).toContain("Mexicanos: sin visa hasta 90 días.");
    expect(renderToStaticMarkup(createElement(AntesDeIrBlock, { view: beforeYouGoView(["Agua"], []), text: T13 }))).not.toContain("Visa");
  });

  it("REQ-10907: con solo visa el bloque 13 se vuelve visible y la vista la lleva (todos los proveedores)", () => {
    const f = { ...fichaEjemplo(), whatToBring: [], requirements: [], visa: ["Sin visa."] };
    expect(blocksFor(f, ctx)).toContain("antes-de-ir");
    expect(blocksFor({ ...f, visa: [] }, ctx)).not.toContain("antes-de-ir");
    const v = fichaViews({ f, flags: {}, today: "2026-12-11", whatsapp: null, prefill: {}, reviews: { items: [], total: 0 }, transport: [], kiwitaxi: null, others: { paid: [], free: [], includePaid: true } } as never);
    expect(v["antes-de-ir"]?.view?.visa).toEqual(["Sin visa."]);
    expect(v["antes-de-ir"]?.text.visa).toBe("Visa y requisitos");
  });
});

describe("REQ-11473: sin texto del gestor, la visa sale por país (todos los viajes)", () => {
  it("REQ-11473: viaje de agencia sin visa capturada: requisitos de sus países con fuente; con texto del gestor, gana el gestor", () => {
    const sin = tripToFicha({ ...base({ visaInfo: "" } as never), country: { code: "FR", name: "Francia" }, countries: ["FR", "BE"] });
    expect((sin.visa ?? []).length).toBeGreaterThan(1);
    expect((sin.visa ?? []).at(-1)).toMatch(/^Fuente: /);
    expect(blocksFor(sin, ctx).includes("antes-de-ir")).toBe(true);
    expect(tripToFicha({ ...base({}, VISA), countries: ["MY"] }).visa).toEqual(["Mexicanos: sin visa hasta 90 días.", "Pasaporte con 6 meses de vigencia.", MX]);
  });

  it("REQ-11473: sin `countries` usa el país principal", () => {
    const f = tripToFicha(base({ visaInfo: "" } as never));
    expect((f.visa ?? [])[0]).toMatch(/Malasia|visa/i);
    expect(checkFicha(f).ok).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildFieldPatchSql, filterRefs } from "./field-patch";
import { EDITADO } from "./editado";

const rows = [
  { ref: "FCH-R1", trip: { minPax: 2, importantInfo: "Lleva pasaporte.\nHabitación triple: es una doble con cama plegable.", titleEs: "No se toca" } },
  { ref: "FCH-L9", trip: { minPax: 2, importantInfo: "It's fine", status: "draft" } },
];

describe("REQ-10726 corrección puntual de campos de viajes", () => {
  it("REQ-10726: escribe solo los campos pedidos, por id y agencia", () => {
    const r = buildFieldPatchSql(rows, "FCH", ["minPax", "importantInfo"], "ag-fch");
    expect(r.ids).toEqual(["fch-fch-r1", "fch-fch-l9"]);
    expect(r.sql[0]).toBe(`UPDATE "Trip" SET "minPax"=2,"importantInfo"='Lleva pasaporte.\nHabitación triple: es una doble con cama plegable.',${EDITADO} WHERE "id"='fch-fch-r1' AND "agencyId"='ag-fch';`);
    expect(r.sql.join("\n")).not.toMatch(/titleEs|status|slug|code|images|difficultyLevel|category/);
  });
  it("REQ-10726: escapa las comillas", () => {
    expect(buildFieldPatchSql(rows, "FCH", ["importantInfo"], "ag-fch").sql[1]).toContain(`'It''s fine'`);
  });
  it("REQ-10726: rechaza campos fuera de la lista cerrada y campos que el archivo no trae", () => {
    expect(() => buildFieldPatchSql(rows, "FCH", ["status"], "ag-fch")).toThrow(/no permitido/);
    expect(() => buildFieldPatchSql(rows, "FCH", [], "ag-fch")).toThrow(/al menos un campo/);
    expect(() => buildFieldPatchSql([{ ref: "X", trip: {} }], "FCH", ["minPax"], "ag-fch")).toThrow(/no trae/);
  });
  it("REQ-10726: con el archivo de Fantástica China salen 51 UPDATE, uno por viaje", () => {
    const b = JSON.parse(readFileSync("imports/fantasticachina-2027.json", "utf8")) as { agency: { id: string; initials: string }; trips: { ref: string; trip: Record<string, unknown> }[] };
    const r = buildFieldPatchSql(b.trips, b.agency.initials, ["minPax", "importantInfo"], b.agency.id);
    expect(r.sql.length).toBe(51);
    expect(new Set(r.ids).size).toBe(51);
    expect(r.sql.every((s) => s.startsWith(`UPDATE "Trip" SET "minPax"=2,"importantInfo"='`))).toBe(true);
  });
});

describe("REQ-11106 cambio del «desde» de un viaje ya publicado (R2 de Fantástica China a USD 1,548)", () => {
  const opts = [{ id: "v0", name: "Tour regular", mode: "group", adult: 1600, child: null, infant: null, childAgeMin: 3, childAgeMax: 11 }];
  it("REQ-11106: «options» se escribe como JSON y arrastra «priceFrom» (el mínimo de las opciones), sin tocar nada más", () => {
    const r = buildFieldPatchSql([{ ref: "FCH-R2", trip: { options: opts, titleEs: "No se toca" } }], "FCH", ["options"], "ag-fch");
    expect(r.ids).toEqual(["fch-fch-r2"]);
    expect(r.sql[0]).toBe(`UPDATE "Trip" SET "options"='${JSON.stringify(opts)}',"priceFrom"=1600,${EDITADO} WHERE "id"='fch-fch-r2' AND "agencyId"='ag-fch';`);
    expect(r.sql[0]).not.toMatch(/titleEs|status|availability/);
  });
  it("REQ-11106: rechaza opciones sin precio de adulto", () => {
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { options: [{ id: "v0", adult: null }] } }], "FCH", ["options"], "ag-fch")).toThrow(/sin precio/);
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { options: "nada" } }], "FCH", ["options"], "ag-fch")).toThrow(/sin precio/);
  });
  it("REQ-11106 (REQ-12437: hoy 1,600): el filtro de referencias deja solo las pedidas y falla si una no existe en el archivo", () => {
    const b = JSON.parse(readFileSync("imports/fantasticachina-2027.json", "utf8")) as { agency: { id: string; initials: string }; trips: { ref: string; trip: Record<string, unknown> }[] };
    expect(filterRefs(b.trips, "").length).toBe(51);
    const solo = filterRefs(b.trips, " FCH-R2 ");
    expect(solo.map((t) => t.ref)).toEqual(["FCH-R2"]);
    expect(() => filterRefs(b.trips, "FCH-R2,FCH-NO")).toThrow(/FCH-NO/);
    const r = buildFieldPatchSql(solo, b.agency.initials, ["options"], b.agency.id);
    expect(r.sql).toHaveLength(1);
    expect(r.sql[0]).toContain(`"priceFrom"=1600,${EDITADO} WHERE "id"='fch-fch-r2' AND "agencyId"='ag-fch';`);
    expect(r.sql[0]).toContain(`"adult":1600`);
  });

  it("REQ-11170: «extras» se escribe como JSON y no toca «priceFrom»", () => {
    const extras = [{ id: "acro", kind: "optional", name: "Acrobacia en Beijing", price: 60, perPerson: true }];
    const r = buildFieldPatchSql([{ ref: "FCH-R1", trip: { extras } }], "FCH", ["extras"], "ag-fch");
    expect(r.sql).toHaveLength(1);
    expect(r.sql[0]).toContain(`"extras"='${JSON.stringify(extras)}'`);
    expect(r.sql[0]).not.toContain("priceFrom");
  });
});


describe("REQ-11836 edad de niño de Big Bus Londres y Mascate (bigbustours.com/en/london/help y /muscat/help, 22-12-2026)", () => {
  const b = JSON.parse(readFileSync("imports/bigbus-2026.json", "utf8")) as { agency: { id: string; initials: string }; trips: { ref: string; trip: { priceNote: string; options: { childAgeMin: number; childAgeMax: number }[] } }[] };
  it.each([["LON", 4, 15], ["MCT", 3, 11]])("REQ-11836: %s es de %i a %i años en todas sus opciones y ya no dice «se confirma»", (ref, min, max) => {
    const t = b.trips.find((x) => x.ref === ref)!.trip;
    expect(t.options.every((o) => o.childAgeMin === min && o.childAgeMax === max)).toBe(true);
    expect(t.priceNote).toBe(`Precio por persona, desde. Menores de ${min} años, sin costo.`);
  });
  it("REQ-11836: «priceNote» se puede corregir en fichas ya cargadas, solo como texto", () => {
    const r = buildFieldPatchSql(filterRefs(b.trips as never, "LON"), b.agency.initials, ["options", "priceNote"], b.agency.id);
    expect(r.sql[0]).toContain(`"priceNote"='Precio por persona, desde. Menores de 4 años, sin costo.'`);
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { priceNote: 3 } }], "BBT", ["priceNote"], "ag")).toThrow(/texto/);
  });
});

describe("REQ-11835 corrección de fichas dadas de alta a mano (Big Bus)", () => {
  it("REQ-11835: usa el id real del viaje si el archivo lo trae; sin él, el de la carga", () => {
    const b = JSON.parse(readFileSync("imports/bigbus-2026.json", "utf8")) as { agency: { idProduccion: string; initials: string }; trips: { ref: string; id: string; trip: Record<string, unknown> }[] };
    const r = buildFieldPatchSql(filterRefs(b.trips, "LON"), b.agency.initials, ["importantInfo"], b.agency.idProduccion);
    expect(r.ids).toEqual(["cmw1i8wlt0008psp75joe3p6h"]);
    expect(r.sql[0]).toMatch(/WHERE "id"='cmw1i8wlt0008psp75joe3p6h' AND "agencyId"='cmw1i6ny60000psp7qpewtc21';$/);
    expect(new Set(b.trips.map((t) => t.id)).size).toBe(29);
  });
});

describe("REQ-12400 textos corregidos a la base", () => {
  const trip = { itinerary: [{ title: "Día 1", text: "Llegada al hotel." }], endPoint: "Muelle", titleEs: "No se toca" };
  it("REQ-12400: escribe «itinerary» como JSON y «endPoint» como texto, sin tocar nada más", () => {
    const r = buildFieldPatchSql([{ ref: "FCH-R2", trip }], "FCH", ["itinerary", "endPoint"], "ag-fch");
    expect(r.sql[0]).toBe(`UPDATE "Trip" SET "itinerary"='${JSON.stringify(trip.itinerary)}',"endPoint"='Muelle',${EDITADO} WHERE "id"='fch-fch-r2' AND "agencyId"='ag-fch';`);
  });
  it("REQ-12400: rechaza un itinerario vacío o mal formado y un punto final que no es texto", () => {
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { itinerary: [] } }], "FCH", ["itinerary"], "ag-fch")).toThrow(/inválido/);
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { itinerary: [{ title: 1 }] } }], "FCH", ["itinerary"], "ag-fch")).toThrow(/inválido/);
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { endPoint: null } }], "FCH", ["endPoint"], "ag-fch")).toThrow(/texto/);
  });
});

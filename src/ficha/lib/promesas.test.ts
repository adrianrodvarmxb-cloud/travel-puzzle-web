import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { encabezadoIncluye, idiomasSegunIncluye, lineasDeUnaCiudad, nombresDeOpciones, notaEntradas, sinExtrasNoNombrados, tituloCorregido } from "./promesas";
import { guaranteesFor } from "./guarantees";

type Trip = { ref: string; trip: { cities: string[]; durationDays: number; includes: string[]; highlights: string[]; titleEs: string } };
const fch = (JSON.parse(readFileSync("imports/fantasticachina-2027.json", "utf8")) as { trips: Trip[] }).trips;
const viaje = (ref: string) => fch.find((t) => t.ref === ref)!.trip;

describe("Promesas de ficha", () => {
  it("REQ-11964: un programa de una sola ciudad no anuncia vuelos, trenes ni actividades de otra", () => {
    for (const ref of ["FCH-R29", "FCH-L06"]) {
      const t = viaje(ref);
      const texto = lineasDeUnaCiudad([...t.highlights, ...t.includes], t.cities, t.durationDays).join("\n");
      expect(texto).not.toMatch(/vuelos dom|entre ciudades|trenes|Pato|Guilin \(|acrobacia/i);
      expect(texto).toMatch(/Traslados aeropuerto/);
    }
    const macao = viaje("FCH-R23");
    expect(lineasDeUnaCiudad(macao.includes, macao.cities, macao.durationDays).join("\n")).not.toMatch(/^Hoteles/m);
    const beijing = viaje("FCH-R4");
    expect(lineasDeUnaCiudad(beijing.includes, beijing.cities, 4).join("\n")).toMatch(/Pato Laqueado/);
    const varias = viaje("FCH-R3");
    expect(lineasDeUnaCiudad(varias.includes, varias.cities, 10)).toEqual(varias.includes);
  });

  it("REQ-11965: en un viaje con cancelación caso por caso no sale la tabla general de la garantía", () => {
    const base = { provider: "propios", section: "experiencias" as const, taxonomy: { tipo: null, temas: [], atributos: [] }, price: null, booking: { mode: "request" as const, chargedBy: "travelpuzzle" as const, leadHours: null }, providerId: "ag-fch", lang: "es" as const };
    const ids = (id: string) => guaranteesFor({ ...base, id }, { providerGuarantees: true }).map((g) => g.id);
    expect(ids("fch-fch-l01")).toEqual(["proveedor-reembolso"]);
    expect(ids("fch-fch-r1")).toContain("proveedor-cancelacion");
  });

  it("REQ-11969: si «Incluye» limita el idioma del guía, no se anuncia otro", () => {
    expect(idiomasSegunIncluye(["es", "en", "pt"], ["Pick-up en hoteles", "Guía Turístico en Portugués"])).toEqual(["pt"]);
    expect(idiomasSegunIncluye(["en"], ["Guia en español o inglés según opción elegida"])).toEqual(["es", "en"]);
    expect(idiomasSegunIncluye(["es", "en"], ["Guía bilingüe", "Audioguía en inglés"])).toEqual(["es", "en"]);
  });

  it("REQ-12432: «guías de habla hispana … en el resto, en inglés» es guía en español e inglés (todas las fichas FCH que lo dicen)", () => {
    const con = fch.filter((t) => t.trip.includes.some((l) => /gu[ií]as? .*habla hispana/i.test(l)));
    expect(con.length).toBeGreaterThan(0);
    for (const t of con) expect(idiomasSegunIncluye(["es", "en"], t.trip.includes)).toContain("es");
    expect(idiomasSegunIncluye(["es", "en"], viaje("FCH-R9").includes)).toEqual(["es", "en"]);
    expect(idiomasSegunIncluye(["en"], ["Guía de habla inglesa"])).toEqual(["en"]);
  });

  it("REQ-11970: el traslado de Ilha Grande dice que sale del muelle de Abraão", () => {
    const t = tituloCorregido("transfer-hotel-de-ilha-grande-a-aeropuerto-de-rio-de-janeiro", "es", "Transfer Hotel de Ilha Grande a Aeropuerto de Río de Janeiro");
    expect(t).toContain("muelle de Abraão");
    expect(t).not.toContain("Hotel");
    expect(tituloCorregido("otro", "es", "Igual")).toBe("Igual");
  });

  it("REQ-11971: dos opciones con el mismo nombre usan el nombre de servicio de Reservar", () => {
    const ops = [{ id: "1", name: "Anakena · 09:30" }, { id: "2", name: "Anakena · 09:30" }];
    const desc = new Map([["1", "Anakena - Servicio Regular"], ["2", "Anakena - Servicio Privado"]]);
    expect(nombresDeOpciones(ops, desc).map((o) => o.name)).toEqual(["Anakena - Servicio Regular", "Anakena - Servicio Privado"]);
    const distintas = [{ id: "1", name: "A · 09:00" }, { id: "2", name: "A · 11:00" }];
    expect(nombresDeOpciones(distintas, desc)).toEqual(distintas);
  });

  it("REQ-11972: sin extras en el nombre de ninguna opción, «Incluye» no remite a ellos", () => {
    const l = ["Boleto de autobús", "Extras de la opción elegida (crucero) cuando su nombre los indica"];
    expect(sinExtrasNoNombrados(l, ["Discover · 24 horas", "Essential · 24 horas"])).toEqual(["Boleto de autobús"]);
    expect(sinExtrasNoNombrados(l, ["Discover · 24 horas", "Essential · 24 horas, con crucero 1 h"])).toEqual(l);
  });

  it("REQ-11974: con «entrada incluida» entre lugares se dice cuál entrada anuncia el operador", () => {
    const nota = notaEntradas(["Sacra Capilla", "•\tAcceso VIP: Entrada exclusiva a la Basílica  incluida."], "es");
    expect(nota).toContain("«Acceso VIP: Entrada exclusiva a la Basílica incluida.»");
    expect(notaEntradas(["Sacra Capilla"], "es")).toBeNull();
  });

  it("REQ-11975: en un free tour la lista se titula «Qué verás»", () => {
    expect(encabezadoIncluye(true, "es", "Incluye")).toBe("Qué verás");
    expect(encabezadoIncluye(true, "de", "Inklusive")).toBe("Das sehen Sie");
    expect(encabezadoIncluye(false, "es", "Incluye")).toBe("Incluye");
  });
});

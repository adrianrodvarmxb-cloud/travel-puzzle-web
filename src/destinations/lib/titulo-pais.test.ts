import { describe, it, expect } from "vitest";
import { destinationTree } from "./catalog";
import type { CountryNode, TourCardModel } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { countryPage } from "./page-model";
import { descripcionPais, tituloPais } from "./titulo-pais";

const site = "https://travelpuzzle.com.mx";
const tree = destinationTree({ ...fx, tours: [tour(20, 2, { title: "Cusco colonial", reviews: 700 }), tour(10, 1, { title: "Centro Histórico", reviews: 900 })].map((t) => ({ ...t, providerId: "bemyguest" })), trips: [], now: new Date("2026-11-05T12:00:00Z") });
const peru = tree.find((c) => c.iso2 !== "MX")!;
const circuito = { ...peru.cities[0].paidTours[0], id: "c1", kind: "own", formato: "circuito" } as TourCardModel;
const conCircuito: CountryNode = { ...peru, cities: [{ ...peru.cities[0], ownTrips: [circuito] }, ...peru.cities.slice(1)] };

describe("REQ-11576: título de país «desde México» (G-MX1, Adri 18-12-2026)", () => {
  it("REQ-11576: con circuitos de agencia, «Viajes a {país} desde México: circuitos y tours»", () => {
    expect(tituloPais(conCircuito, "es")).toBe(`Viajes a ${peru.name} desde México: circuitos y tours | Travel Puzzle`);
    expect(countryPage(conCircuito, site).meta.title).toBe(`Viajes a ${peru.name} desde México: circuitos y tours | Travel Puzzle`);
  });
  it("REQ-11576: sin circuitos no promete circuitos: «Tours en {país} desde México: excursiones y free tours»", () => {
    expect(countryPage(peru, site).meta.title).toBe(`Tours en ${peru.name} desde México: excursiones y free tours | Travel Puzzle`);
  });
  it("REQ-11576 y REQ-12247: México sin «desde México»; los demás idiomas conservan el título de antes", () => {
    const mx = tree.find((c) => c.iso2 === "MX")!;
    expect(tituloPais(mx, "es")).toContain("excursiones y free tours"); // REQ-12247: México ya no queda solo con el nombre
    expect(countryPage(mx, site).meta.title).toBe("Tours en México: excursiones y free tours | Travel Puzzle"); // REQ-12247
    expect(tituloPais(conCircuito, "en")).toBeNull();
  });
  it("REQ-11576: la descripción en español dice «desde México» y no pasa de 160 caracteres", () => {
    const d = countryPage(conCircuito, site).meta.description!;
    expect(d).toMatch(/desde México/);
    expect(d.length).toBeLessThanOrEqual(160);
  });
  it("REQ-11576: con más ciudades la lista cierra con un solo «y»: «París, Niza, Lyon y más»", () => {
    expect(descripcionPais(peru, "es", "París, Niza y Lyon", true)).toContain("en París, Niza, Lyon y más.");
    expect(descripcionPais(peru, "es", "París, Niza y Lyon", false)).toContain("en París, Niza y Lyon.");
  });
});

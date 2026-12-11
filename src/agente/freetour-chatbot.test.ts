// REQ-11179: FREETOUR llega a Mila solo con FREETOUR_CHATBOT_ENABLED (soporte de FREETOUR: «Sí» al asistente, 2-12-2026;
// el PO lo dio por aprobado el 7-12-2026). Apagada, todo igual que la decisión 42. npx vitest run src/agente/freetour-chatbot.test.ts
import { describe, it, expect } from "vitest";
import { aTourAgente, buscarViajes, listaProveedores, FREETOUR, type TourIndiceRow, type ViajeAgente } from "./lib/catalogo";
import { toursProveedoresAgente } from "./catalogo";
import { agentView } from "@/ficha/lib/agent-view";
import type { FichaModel } from "@/ficha/lib/model";

const fila = (o: Partial<TourIndiceRow> = {}): TourIndiceRow => ({
  id: "ft-1", slug: "free-tour-centro-historico-cdmx", providerId: FREETOUR, title: "Free tour por el Centro Histórico", brief: "Zócalo y Templo Mayor",
  priceValue: 0, priceCurrency: "EUR", durationMinutes: 120, departureDates: "[]", citySlug: "ciudad-de-mexico",
  cityTranslations: JSON.stringify({ es: "Ciudad de México" }), countryIso2: "MX", countryTranslations: JSON.stringify({ es: "México" }), ...o,
});
const viaje = (o: Partial<ViajeAgente>): ViajeAgente => ({ slug: "x", path: "/x", title: "Free tour Centro Histórico", summary: "", places: "México", cities: ["Ciudad de México"],
  kind: "tour", agencyId: null, price: null, durationDays: 1, dates: [], ...o });

describe("REQ-11179: FREETOUR para Mila tras FREETOUR_CHATBOT_ENABLED", () => {
  it("REQ-11179: apagada, FREETOUR sigue bloqueado en la lista, el índice, la búsqueda y la vista de Mila", () => {
    expect(listaProveedores([]).find((p) => p.id === FREETOUR)).toMatchObject({ bloqueado: true });
    expect(toursProveedoresAgente()).toEqual(["tangol"]);
    expect(aTourAgente(fila(), "es")).toBeNull();
    expect(buscarViajes([viaje({ proveedor: FREETOUR })], { q: "centro historico", proveedores: [FREETOUR] })).toEqual([]);
    expect(agentView({ provider: FREETOUR } as FichaModel, { path: "/x" })).toBeNull();
  });
  it("REQ-11179: encendida, FREETOUR se desbloquea y sus tours entran a la búsqueda como uno más", () => {
    expect(listaProveedores([], { freetour: true }).find((p) => p.id === FREETOUR)).toMatchObject({ bloqueado: false });
    expect(toursProveedoresAgente({ freetour: true })).toEqual(["tangol", FREETOUR]);
    expect(aTourAgente(fila(), "es", { freetour: true })).toMatchObject({ proveedor: FREETOUR, path: "/destinos/mx/ciudad-de-mexico/free-tour-centro-historico-cdmx" });
    expect(buscarViajes([viaje({ proveedor: FREETOUR })], { q: "centro historico", proveedores: [FREETOUR], freetour: true })).toHaveLength(1);
  });
  it("REQ-11179: un free tour no queda sin precio: Mila lo dice como la ficha (propina al guía al final)", () => {
    expect(aTourAgente(fila(), "es", { freetour: true })?.price).toBe("Free tour: al final, deja al guía la propina que consideres justa");
    expect(aTourAgente(fila({ priceValue: 15 }), "es", { freetour: true })?.price).toMatch(/^EUR 15 por persona$/);
  });
  it("REQ-11179: encendida en el sitio pero apagada en el agente (switch del negocio) no sale: manda la lista de proveedores encendidos", () => {
    expect(buscarViajes([viaje({ proveedor: FREETOUR })], { q: "centro historico", proveedores: ["tangol"], freetour: true })).toEqual([]);
  });
});

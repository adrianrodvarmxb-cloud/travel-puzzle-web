// REQ-11008 (lote 01). npx vitest run src/agente/lib/consulta-mila.req11008-l01.test.ts
import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";
import { autorizado, buscarViajes, type ViajeAgente } from "./catalogo";
import { consultaLegal } from "./legal";
import { detalleAgente } from "./detalle";
import { readMila } from "@/ficha/lib/readers/mila";
import { tripFichaModel } from "@/ficha/lib/trip-input";
import type { StoredTrip } from "@/trips/manage";

const v = (o: Partial<ViajeAgente>): ViajeAgente => ({ slug: "x", path: "/viajes/peru/x", title: "Tour", summary: "", places: "Perú", cities: [], kind: "tour",
  agencyId: null, price: "$1,000 MXN", durationDays: 1, dates: [], ...o });

// REQ-3351
describe("REQ-3351: G1 = B, Mila consulta ella misma en línea con herramientas", () => {
  it("REQ-3351: las herramientas responden lo que Mila pregunta en el momento (viajes y legal) y solo con la llave del agente", () => {
    const catalogo = [v({ slug: "cusco", title: "Machu Picchu desde Cusco", cities: ["Cusco"] }), v({ slug: "oaxaca", title: "Oaxaca mágico", places: "México", cities: ["Oaxaca"] })];
    expect(buscarViajes(catalogo, { q: "machu picchu", proveedores: ["propios"] }).map((x) => x.slug)).toEqual(["cusco"]);
    const legal = consultaLegal("¿puedo cancelar?", { terminos: "TRAVEL PUZZLE.\n## Política de cancelación\nSegún el proveedor.", privacidad: "x" }, "https://x");
    expect(legal.secciones[0]).toMatchObject({ documento: "terminos", titulo: "Política de cancelación" });
    const llave = "k".repeat(32);
    expect(autorizado(`Bearer ${llave}`, llave)).toBe(true);
    expect(autorizado("Bearer otra", llave)).toBe(false);
  });
});

// REQ-3352
describe("REQ-3352: G2 = A, Mila manda las fotos del viaje como imagen", () => {
  it("REQ-3352: la ficha para Mila trae las fotos del viaje como URL absolutas de imagen (todas, según el alcance de REQ-031 de zoefel-mila)", () => {
    const f = tripFichaModel({ trip: fixture as unknown as StoredTrip, translations: null, agencyName: fixture.agencyName }, { lang: "es", env: {}, siteUrl: "https://travelpuzzle.com.mx" });
    const d = detalleAgente(f, readMila(f, { path: "/viajes/malasia/x" })!, { base: "https://travelpuzzle.com.mx", agencyId: null });
    expect(fixture.images.length).toBeGreaterThan(0);
    expect(d.fotos).toHaveLength(fixture.images.length);
    expect(d.fotos.every((x) => /^https:\/\/.+/.test(x.url))).toBe(true);
  });
});

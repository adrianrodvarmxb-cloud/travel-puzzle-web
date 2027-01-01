import { describe, expect, it } from "vitest";
import { cambioDeMarcas, mapaDelDia } from "./dia";

const p = (q: string | null, estado: "confirmada" | "cancelada" = "confirmada") => ({ estado, mapa: q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null });

describe("mapaDelDia", () => {
  it("REQ-12503: un punto abre ese lugar; varios, la ruta del día en orden y sin repetir", () => {
    expect(mapaDelDia([p("1,2")])).toBe(p("1,2").mapa);
    const ruta = new URL(mapaDelDia([p("1,2"), p("Estación Central"), p("3,4"), p("1,2")])!);
    expect(ruta.pathname).toBe("/maps/dir/");
    expect([ruta.searchParams.get("origin"), ruta.searchParams.get("waypoints"), ruta.searchParams.get("destination")]).toEqual(["1,2", "Estación Central", "3,4"]);
  });
  it("REQ-12503: sin puntos, o solo cancelados, no hay mapa", () => {
    expect(mapaDelDia([p(null), p("1,2", "cancelada")])).toBeNull();
  });
});

describe("cambioDeMarcas", () => {
  it("REQ-12502: toma la fecha nueva del aviso de cambio del operador; otras marcas no cuentan", () => {
    expect(cambioDeMarcas(["viaje_recordatorio", "viaje_vigilancia_fecha_2027-03-10", "viaje_vigilancia_fecha_2027-03-05"])).toBe("2027-03-05");
    expect(cambioDeMarcas(["viaje_vigilancia_cancelada"])).toBeNull();
  });
});

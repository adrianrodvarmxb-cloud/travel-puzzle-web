import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { compraVencida } from "./compra-vencida";

describe("REQ-11963: los circuitos de Destino Colombia del archivo de carga", () => {
  it("REQ-11963: los 10 con compra hasta el 15-12-2026 se leen como vencidos", () => {
    const filas = JSON.parse(readFileSync("imports/destinocolombia-2026.json", "utf8"));
    const lista = (Array.isArray(filas) ? filas : Object.values(filas).find(Array.isArray)) as { trip: { importantInfo: string } }[];
    expect(lista.filter((f) => compraVencida(f.trip.importantInfo, new Date("2026-12-23T12:00:00Z")))).toHaveLength(10);
  });
});

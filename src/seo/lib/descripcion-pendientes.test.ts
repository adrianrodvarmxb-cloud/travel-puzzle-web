// REQ-11454 (reporte de D1 del 20-12-2026, run 50585884965): la lista de pendientes del cron de descriptions propias
// (SQL_PENDIENTES, 3,864 filas × 454 al día y creciendo) se lee una vez cada 3 horas; cada corrida solo descarta por llave.
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { LOTE_PENDIENTES, SQL_HECHAS, siguientesPendientes } from "./descripcion-propia";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[] } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };

describe("REQ-11454: pendientes del cron de descriptions propias desde una lista guardada", () => {
  it("REQ-11454: salta los ya hechos y respeta el orden y el límite", () => {
    expect(siguientesPendientes(["a", "b", "c", "d", "e"], new Set(["a", "c"]), 2)).toEqual(["b", "d"]);
  });
  it("REQ-11454: con la lista agotada no devuelve nada (espera la siguiente lectura)", () => {
    expect(siguientesPendientes(["a", "b"], new Set(["a", "b"]), 3)).toEqual([]);
  });
  it("REQ-11454: el lote cubre las 3 horas de la caché (60 corridas × 3 tours)", () => {
    expect(LOTE_PENDIENTES).toBe(180);
  });
  it("REQ-11454: los hechos se leen por la llave primaria (tourId, language) con un solo parámetro (D1 admite 100)", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(readFileSync("migrations/0050_tour_descripcion_propia.sql", "utf8"));
    const plan = d.prepare(`EXPLAIN QUERY PLAN ${SQL_HECHAS}`).all('["a","b"]').map((r) => String(r.detail)).join(" | ");
    expect(plan).toMatch(/SEARCH TourDescripcionPropia USING .*\(tourId=\? AND language=\?\)/);
  });
});

// REQ-11454 (reporte de D1 del 20-12-2026, run 50585884965): la lista de pendientes del cron de descriptions propias
// (SQL_PENDIENTES, 3,864 filas × 454 al día y creciendo) se lee una vez por hora; cada corrida solo descarta por llave.
import { describe, expect, it } from "vitest";
import { LOTE_PENDIENTES, SQL_HECHAS, siguientesPendientes } from "./descripcion-propia";

describe("REQ-11454: pendientes del cron de descriptions propias desde una lista por hora", () => {
  it("REQ-11454: salta los ya hechos y respeta el orden y el límite", () => {
    expect(siguientesPendientes(["a", "b", "c", "d", "e"], new Set(["a", "c"]), 2)).toEqual(["b", "d"]);
  });
  it("REQ-11454: con la lista agotada no devuelve nada (espera la siguiente lectura)", () => {
    expect(siguientesPendientes(["a", "b"], new Set(["a", "b"]), 3)).toEqual([]);
  });
  it("REQ-11454: el lote cubre una hora de corridas (20 corridas × 3 tours)", () => {
    expect(LOTE_PENDIENTES).toBe(60);
  });
  it("REQ-11454: los hechos se leen por la llave primaria (tourId, language), con un parámetro por id", () => {
    expect(SQL_HECHAS(3)).toBe(`SELECT "tourId" AS id FROM "TourDescripcionPropia" WHERE "language" = 'es' AND "tourId" IN (?, ?, ?)`);
  });
});

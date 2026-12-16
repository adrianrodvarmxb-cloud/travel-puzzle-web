import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { recordSearchEvent, type LogDb } from "./log";

// REQ-344
describe("REQ-344: ola S4, migración propuesta y aviso; sin tabla, registrar no tumba nada", () => {
  it("REQ-344: la migración 0019 crea search_log_daily y el aviso propuesto vive en docs/legal", () => {
    const sql = readFileSync("migrations/0019_search_log_daily.sql", "utf8");
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS "search_log_daily"/);
    const aviso = readFileSync("docs/legal/propuesta-aviso-busquedas-2026-11.md", "utf8");
    expect(aviso).toMatch(/REQ-344/);
    expect(aviso).toMatch(/## Texto propuesto/);
  });

  it("REQ-344: si la tabla no existe, recordSearchEvent devuelve false y lo deja en el log", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const db: LogDb = { prepare: () => ({ bind: () => ({ run: () => Promise.reject(new Error("no such table: search_log_daily")) }) }) };
    const ok = await recordSearchEvent({ db: () => db, now: () => Date.parse("2026-11-10T18:00:00Z"), enabled: true },
      { kind: "search", language: "es", query: "lisboa", results: 3, corrected: false });
    expect(ok).toBe(false);
    expect(error).toHaveBeenCalledWith("[busqueda-log] no se registró:", "no such table: search_log_daily");
    error.mockRestore();
  });
});

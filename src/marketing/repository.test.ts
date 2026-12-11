import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createMarketingRepo, type Db } from "./repository";

type Sql = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Sql };
const SQL = readFileSync("migrations/0039_marketing_preference.sql", "utf8");
const T1 = "a".repeat(43);
const T2 = "b".repeat(43);

function setup(withTable = true) {
  const sql = new DatabaseSync(":memory:");
  if (withTable) sql.exec(SQL);
  const db: Db = {
    all: async <T,>(s: string, ...p: unknown[]) => sql.prepare(s).all(...p) as T[],
    run: async (s: string, ...p: unknown[]) => { sql.prepare(s).run(...p); },
  };
  let n = 0;
  return { sql, repo: createMarketingRepo(db, { newToken: () => [T1, T2][n++] ?? T2 }) };
}

describe("REQ-11202 / REQ-11203: migración 0039 y repositorio de preferencias", () => {
  it("REQ-11202: guarda el consentimiento por huella del correo (nunca el correo), con fecha, versión y método; se puede volver a correr", async () => {
    const { sql, repo } = setup();
    sql.exec(SQL);
    await repo.recordConsent(" Ana@Mail.com ", { version: "2026-12-11", method: "casilla-reserva", now: "2026-12-11T10:00:00.000Z" });
    const rows = sql.prepare(`SELECT * FROM "MarketingPreference"`).all() as Record<string, string>[];
    expect(rows).toHaveLength(1);
    expect(rows[0].emailHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows)).not.toContain("ana@mail.com");
    expect(rows[0]).toMatchObject({ consentAt: "2026-12-11T10:00:00.000Z", consentVersion: "2026-12-11", consentMethod: "casilla-reserva", optOutAt: null, token: T1 });
    expect(await repo.get("ana@mail.com")).toEqual({ consentAt: "2026-12-11T10:00:00.000Z", optOutAt: null, token: T1 });
  });
  it("REQ-11203: la baja con el token apaga el consentimiento; un token desconocido no cambia nada; volver a aceptar en otra reserva lo reactiva con el mismo token", async () => {
    const { repo } = setup();
    await repo.recordConsent("ana@mail.com", { version: "v", method: "m", now: "2026-12-11T10:00:00.000Z" });
    expect(await repo.optOut(T2, "2026-12-12T00:00:00.000Z")).toBe(false);
    expect(await repo.optOut(T1, "2026-12-12T00:00:00.000Z")).toBe(true);
    expect((await repo.get("ana@mail.com"))?.optOutAt).toBe("2026-12-12T00:00:00.000Z");
    expect(await repo.optOut(T1, "2026-12-13T00:00:00.000Z")).toBe(true); // idempotente
    expect((await repo.get("ana@mail.com"))?.optOutAt).toBe("2026-12-12T00:00:00.000Z");
    await repo.recordConsent("ana@mail.com", { version: "v", method: "m", now: "2026-12-20T00:00:00.000Z" });
    expect(await repo.get("ana@mail.com")).toEqual({ consentAt: "2026-12-20T00:00:00.000Z", optOutAt: null, token: T1 });
  });
  it("REQ-11204: sin la tabla (migración sin aplicar), get da null y nadie recibe recomendaciones (falla cerrada)", async () => {
    const { repo } = setup(false);
    expect(await repo.get("ana@mail.com")).toBeNull();
  });
});

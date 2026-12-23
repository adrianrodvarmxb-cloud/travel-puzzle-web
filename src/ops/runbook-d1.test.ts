import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";

const runbook = readFileSync("docs/runbooks/rollback.md", "utf8");

describe("runbook de restauración de D1", () => {
  it("REQ-12253: explica cada tabla virtual que impide exportar la base completa", () => {
    const sql = readdirSync("migrations").map((f) => readFileSync(`migrations/${f}`, "utf8")).join("\n");
    const virtuales = [...sql.matchAll(/CREATE VIRTUAL TABLE (?:IF NOT EXISTS )?"?(\w+)/gi)].map((m) => m[1]);
    expect(virtuales.length).toBeGreaterThan(0);
    for (const t of virtuales) expect(runbook).toContain(`${t}*`);
  });
});

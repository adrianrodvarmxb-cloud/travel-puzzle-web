import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("REQ-768: ensayo de la copia exacta", () => {
  it("REQ-768: escribe el reporte aunque su carpeta no exista (runner limpio)", () => {
    const dir = mkdtempSync(join(tmpdir(), "crudo-"));
    const reporte = join(dir, "no-existe", "reporte.json");
    try {
      execFileSync("npx", ["tsx", "src/scripts/raw-backfill.ts", "--solo", "imports/destinocolombia-2026.json", "--reporte", reporte], { stdio: "pipe" });
      expect(existsSync(reporte)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});

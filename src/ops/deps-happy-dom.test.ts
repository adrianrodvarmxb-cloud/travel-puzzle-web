import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// REQ-12230
describe("happy-dom sin la falla crítica", () => {
  it("REQ-12230: toda copia de happy-dom en el lockfile es 20.14.7 o posterior", () => {
    const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as { packages: Record<string, { version?: string }> };
    const copias = Object.entries(lock.packages)
      .filter(([ruta]) => ruta.endsWith("node_modules/happy-dom"))
      .map(([, p]) => p.version ?? "");
    expect(copias.length).toBeGreaterThan(0);
    expect(copias.filter((v) => v.localeCompare("20.14.7", "en", { numeric: true }) < 0)).toEqual([]);
  });
});

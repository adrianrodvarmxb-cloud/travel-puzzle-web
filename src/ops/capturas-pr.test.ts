import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("REQ-12343: el humo del PR guarda capturas para el OK visual, sin decidir si pasa y antes de cerrar el sitio", () => {
  const yml = readFileSync(".github/workflows/prueba-humo.yml", "utf8");
  const paso = yml.slice(yml.indexOf("- name: Capturas para el OK visual"), yml.indexOf("- name: Cerrar el sitio local"));
  expect(paso).toContain("continue-on-error: true");
  expect(paso).toContain("src/scripts/capturas.ts");
  expect(paso).toContain("smoke-evidencia/capturas");
  expect(existsSync("src/scripts/capturas.ts")).toBe(true);
  for (const r of JSON.parse(readFileSync("tests/smoke/capturas.json", "utf8"))) expect(r).toMatch(/^\//);
});

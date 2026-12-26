// npx vitest run src/blog/enlaces-viajes-ocultos.test.ts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// REQ-12330: siglas de las agencias cuyos viajes ocultó el PO. La sigla va en la dirección de la ficha («…-dco-co-c08-001»).
// shortcut: lista a mano porque la prueba no lee la base; al ocultar otra agencia, suma su sigla (o quítala si vuelve).
const OCULTAS = ["dco"]; // Destino Colombia, 24-12-2026: estaban al costo
const FICHA_OCULTA = new RegExp(`/(?:destinos|viajes)/[a-z0-9/-]*-(?:${OCULTAS.join("|")})-[a-z]{2}-[a-z]\\d{2}-\\d{3}`, "g");

const archivos = ["src/blog/content", "src/destinations/content"].flatMap((d) =>
  readdirSync(d, { recursive: true, encoding: "utf8" }).filter((f) => /\.(ts|tsx|json)$/.test(f)).map((f) => join(d, f)));

describe("REQ-12330: el blog y las guías no venden viajes ocultos", () => {
  it("REQ-12330: ningún texto enlaza la ficha de una agencia oculta", () => {
    expect(archivos).toEqual(expect.arrayContaining(["src/blog/content/diario.json", "src/blog/content/pilares.ts", "src/destinations/content/guias.json"]));
    expect(archivos.flatMap((f) => (readFileSync(f, "utf8").match(FICHA_OCULTA) ?? []).map((e) => `${f}: ${e}`))).toEqual([]);
  });
  it("REQ-12330: reconoce la ficha oculta y deja pasar las publicadas", () => {
    expect("/destinos/co/cartagena/colombia-tres-perlas-del-caribe-8-dias-dco-co-c08-004".match(FICHA_OCULTA)).toHaveLength(1);
    expect("/destinos/cn/pekin/china-beijing-shanghai-6-dias-fch-cn-c06-009".match(FICHA_OCULTA)).toBeNull();
  });
});

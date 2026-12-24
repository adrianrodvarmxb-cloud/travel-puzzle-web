import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// REQ-11874: el tope de la corrida debe alcanzar para su peor caso; si no, GitHub la cancela a media publicación.
const n = (yml: string, re: RegExp) => Number(yml.match(re)?.[1]);

describe.each(["blog-diario", "guias-ciudad"])("%s", (flujo) => {
  const yml = readFileSync(`.github/workflows/${flujo}.yml`, "utf8");
  const tope = n(yml, /timeout-minutes: (\d+)/);
  const esperaDeploy = n(yml, /--minutos (\d+)/);

  it("REQ-11874: espera al deploy lo que tarda hoy con uno en cola (2 h)", () => {
    expect(esperaDeploy).toBeGreaterThanOrEqual(120);
  });

  it("REQ-11874: el tope cubre preparar, esperar a main, el humo repetido y el deploy", () => {
    const [preparar, esperarMain, humoDosVeces] = [15, 20, 45];
    expect(tope).toBeGreaterThanOrEqual(preparar + esperarMain + humoDosVeces + esperaDeploy);
  });

  it("REQ-11874: si la corrida se cancela, también deja el motivo en un issue", () => {
    expect(yml).toMatch(/name: Dejar el motivo en un issue \(NO PUBLICADO\)\s+if: failure\(\) \|\| cancelled\(\)/);
  });
});

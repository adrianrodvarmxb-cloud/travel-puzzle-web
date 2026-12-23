// npx vitest run src/ops/lib/version-humo.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { cabeceraDeVersion, configCi, conVersion, versionActual } from "./version-humo";

type Step = { name?: string; if?: string; run?: string };
const pasos = (f: string, job: string) => (parse(readFileSync(f, "utf8")) as { jobs: Record<string, { steps: Step[] }> }).jobs[job].steps;

describe("REQ-12236: humo sin Preview URLs", () => {
  const wrangler = readFileSync("wrangler.jsonc", "utf8");

  it("REQ-12236: las Preview URLs quedan apagadas en la configuración", () => {
    expect(wrangler).toMatch(/"preview_urls": false/);
    for (const f of [".github/workflows/prueba-humo.yml", ".github/workflows/deploy-cloudflare.yml"])
      expect(readFileSync(f, "utf8"), f).not.toMatch(/--preview-alias/);
  });

  it("REQ-12236: cabecera, versión publicada y marca de versión", () => {
    expect(cabeceraDeVersion("abc")["Cloudflare-Workers-Version-Overrides"]).toBe('travel-puzzle-web="abc"');
    expect(versionActual('aviso\n{"versions":[{"version_id":"nueva","percentage":0},{"version_id":"vieja","percentage":100}]}')).toBe("vieja");
    expect(() => versionActual('{"versions":[]}')).toThrow();
    expect(conVersion(new Response("x", { status: 307 }), "v1").headers.get("x-tp-version")).toBe("v1");
  });

  it("REQ-12236: la configuración del PR no lleva dominios y solo D1 y fotos van remotos", () => {
    const ci = configCi(wrangler);
    expect(ci).not.toMatch(/"routes"/);
    expect(ci).toMatch(/"binding": "DB", "remote": true/);
    expect(ci).toMatch(/"binding": "TRIP_IMAGES", "remote": true/);
    expect(ci).not.toMatch(/"(CACHE_KV|RAW_ARCHIVE)", "remote"/);
  });

  it("REQ-12236: el PR no sube versiones: levanta el Worker en el runner", () => {
    const run = pasos(".github/workflows/prueba-humo.yml", "smoke").map((s) => s.run ?? "").join("\n");
    expect(run).not.toMatch(/opennextjs-cloudflare (upload|deploy)|wrangler (versions|deploy)/);
    expect(run).toMatch(/wrangler dev -c wrangler\.ci\.jsonc/);
  });

  it("REQ-12236: el deploy prueba la versión al 0 % y regresa a la anterior si no publica o si falla", () => {
    const d = pasos(".github/workflows/deploy-cloudflare.yml", "deploy");
    const at = (n: string) => d.findIndex((s) => s.name === n);
    const cero = d[at("Poner la versión subida al 0 %")];
    expect(cero.run).toMatch(/versions deploy "\$prev@100%" "\$vid@0%"/);
    expect(at("Poner la versión subida al 0 %")).toBeLessThan(at("Prueba de humo (antes de publicar)"));
    const quitar = d[at("Quitar la versión de prueba si no se publicó")];
    expect(quitar.if).toMatch(/always\(\).*steps\.publicar\.outcome != 'success'/);
    expect(quitar.run).toMatch(/versions deploy "\$PREV@100%"/);
    expect(d[at("Regresar a la versión anterior si falló")].run).toMatch(/versions deploy "\$PREV@100%"/);
  });
});

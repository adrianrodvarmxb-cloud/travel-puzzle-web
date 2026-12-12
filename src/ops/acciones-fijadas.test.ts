// REQ-11278 (revisión de seguridad 11-12-2026): toda acción de GitHub Actions va fijada a un SHA de commit (inmutable),
// con la versión legible en un comentario, y Dependabot la mantiene al día. Un tag (@v4) se puede mover: si alguien
// compromete la acción, el siguiente run ejecutaría su código con nuestros secretos (Cloudflare, FTP de la pasarela).
// npx vitest run src/ops/acciones-fijadas.test.ts
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { parse } from "yaml";

const DIR = ".github/workflows";
const archivos = readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f));
const usos = archivos.flatMap((f) =>
  readFileSync(`${DIR}/${f}`, "utf8")
    .split("\n")
    .map((linea, i) => ({ f, n: i + 1, linea }))
    .filter((x) => /^\s*(-\s+)?uses:\s/.test(x.linea)),
);

describe("REQ-11278: acciones de GitHub fijadas a SHA y mantenidas por Dependabot", () => {
  it("REQ-11278: hay workflows y acciones que revisar", () => {
    expect(archivos.length).toBeGreaterThan(0);
    expect(usos.length).toBeGreaterThan(0);
  });

  it("REQ-11278: cada `uses:` externo apunta a un SHA de 40 caracteres con su versión en comentario", () => {
    const sueltas = usos.filter(({ linea }) => {
      const ref = linea.replace(/^\s*(-\s+)?uses:\s+/, "");
      if (ref.startsWith("./") || ref.startsWith("docker://")) return false;
      return !/^[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+(\.\d+)*\s*$/.test(ref);
    });
    expect(sueltas.map((x) => `${x.f}:${x.n}: ${x.linea.trim()}`)).toEqual([]);
  });

  it("REQ-11278: Dependabot revisa github-actions y npm, con tope de PRs abiertos", () => {
    const cfg = parse(readFileSync(".github/dependabot.yml", "utf8")) as {
      version: number;
      updates: { "package-ecosystem": string; directory: string; "open-pull-requests-limit"?: number }[];
    };
    expect(cfg.version).toBe(2);
    const eco = cfg.updates.map((u) => u["package-ecosystem"]);
    expect(eco).toContain("github-actions");
    expect(eco).toContain("npm");
    for (const u of cfg.updates) expect(u["open-pull-requests-limit"]).toBeLessThanOrEqual(5);
  });
});

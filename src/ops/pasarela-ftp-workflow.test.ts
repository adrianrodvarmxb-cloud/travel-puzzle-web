// REQ-11131: la pasarela se sube sola a cPanel por FTPS desde GitHub Actions (PO, 6-12-2026: «hazlo tú» → «Action con FTP»).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const wf = readFileSync(".github/workflows/pasarela-cpanel.yml", "utf8");
type Step = { uses?: string; run?: string; name?: string; with?: Record<string, string> };
const y = parse(wf) as { on: Record<string, unknown>; jobs: Record<string, { steps: Step[] }> };
const steps = Object.values(y.jobs).flatMap((j) => j.steps);
const ftp = steps.find((s) => (s.uses ?? "").startsWith("SamKirkland/FTP-Deploy-Action@"))!;

describe("REQ-11131: deploy de la pasarela a cPanel por FTPS", () => {
  it("REQ-11131: se dispara a mano y con cambios en gateway/ en main", () => {
    expect(y.on).toHaveProperty("workflow_dispatch");
    const push = y.on.push as { branches: string[]; paths: string[] };
    expect(push.branches).toEqual(["main"]);
    expect(push.paths).toContain("gateway/**");
  });
  it("REQ-11131: corre las pruebas de la pasarela antes de subir", () => {
    const i = steps.findIndex((s) => (s.run ?? "").includes("npx vitest run gateway"));
    expect(i).toBeGreaterThanOrEqual(0);
    expect(i).toBeLessThan(steps.indexOf(ftp));
  });
  it("REQ-11131: va cifrado (ftps), con versión fija y secretos, sin contraseñas en el archivo", () => {
    expect(ftp.uses).toMatch(/@[0-9a-f]{40}$/); // REQ-11278: fijada a SHA (inmutable), con la versión en el comentario
    expect(wf).toMatch(/SamKirkland\/FTP-Deploy-Action@[0-9a-f]{40} # v\d+\.\d+\.\d+/);
    expect(ftp.with!.protocol).toBe("ftps");
    expect(ftp.with!.server).toBe("${{ secrets.PASARELA_FTP_HOST }}");
    expect(ftp.with!.username).toBe("${{ secrets.PASARELA_FTP_USER }}");
    expect(ftp.with!.password).toBe("${{ secrets.PASARELA_FTP_PASSWORD }}");
  });
  it("REQ-11131: no sube pruebas, .env, node_modules ni el dedupe guardado, y no borra lo que no subió", () => {
    const ex = ftp.with!.exclude;
    for (const p of ["**/*.test.js", "**/.env", "**/node_modules/**", "tmp/dedupe.json"]) expect(ex).toContain(p);
    expect(ftp.with!["dangerous-clean-slate"] ?? "false").toBe("false");
  });
  it("REQ-11131: reinicia la app (tmp/restart.txt) y verifica /health con la versión del commit", () => {
    expect(wf).toContain("tmp/restart.txt");
    const verif = steps.find((s) => (s.run ?? "").includes("/health"))!.run!;
    expect(verif).toContain("GITHUB_SHA");
  });
});

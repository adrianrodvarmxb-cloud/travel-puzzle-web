// npx vitest run src/ops/corrida-sin-jobs-workflow.test.ts
import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

describe("REQ-1603: la corrida de humo sin jobs de un PR del bot no se queda en rojo", () => {
  for (const f of ["blog-diario", "guias-ciudad"]) {
    it(`REQ-1603: ${f} borra solo la corrida con 0 jobs, después de fusionar y con el humo propio antes`, () => {
      const wf = parse(readFileSync(`.github/workflows/${f}.yml`, "utf8"));
      const steps = Object.values(wf.jobs as Record<string, { steps: { name?: string; run?: string }[] }>).flatMap((j) => j.steps);
      const at = (re: RegExp) => steps.findIndex((s) => re.test(s.name ?? ""));
      const i = at(/Quitar la corrida de humo sin jobs/);
      expect(i).toBeGreaterThan(at(/^Merge squash/));
      expect(wf.permissions.actions).toBe("write");
      // Corre el paso real con un `gh` de prueba: la corrida 11 no tiene jobs y la 22 tiene 3.
      const dir = mkdtempSync(join(tmpdir(), "gh-"));
      writeFileSync(join(dir, "gh"), `#!/bin/bash\necho "$*" >> "${dir}/log"\ncase "$*" in *DELETE*) ;; *runs/11/jobs*) echo 0;; *runs/22/jobs*) echo 3;; *) printf '11\\n22\\n';; esac\n`);
      chmodSync(join(dir, "gh"), 0o755);
      execFileSync("bash", ["-e", "-c", steps[i].run!.replace(/\$\{\{[^}]*\}\}/g, "abc")], { env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, REPO: "o/r" } });
      const borradas = readFileSync(join(dir, "log"), "utf8").split("\n").filter((l) => l.includes("DELETE"));
      expect(borradas).toEqual(["api -X DELETE repos/o/r/actions/runs/11"]);
    });
  }
});

// REQ-11279 (revisión de seguridad 11-12-2026): ningún texto libre entra pegado dentro de un `run:` de GitHub Actions.
// `${{ … }}` se sustituye ANTES de que corra el shell: un input o una salida con comillas o `$(…)` se ejecutaría como
// código con los secretos del job. El texto libre entra por `env:` y el script lo lee como "$VARIABLE" (guía de
// endurecimiento de GitHub). Quedan permitidos booleanos, números de PR, SHAs y URLs que el propio job arma con regex.
// npx vitest run src/ops/workflows-sin-inyeccion.test.ts
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { parse } from "yaml";

type Step = { name?: string; run?: string };
type Wf = { on?: { workflow_dispatch?: { inputs?: Record<string, { type?: string }> } }; jobs?: Record<string, { steps?: Step[] }> };

const DIR = ".github/workflows";
const SEGURA =
  /^\s*(github\.(run_id|run_attempt|repository|server_url|sha|event_name|workflow|ref_name|event\.pull_request\.number|event\.schedule)|secrets\.\w+|vars\.\w+|env\.\w+|runner\.temp|steps\.(pr|merge)\.outputs\.(number|sha)|steps\.version\.outputs\.(url|id)|steps\.tail\.outputs\.pid|steps\.lista\.outputs\.existe)\s*$/;

/** Expresiones de `run:` que meten texto libre al shell (REQ-11279). */
function expresionesInseguras(wf: Wf): string[] {
  const inputs = wf.on?.workflow_dispatch?.inputs ?? {};
  const malas: string[] = [];
  for (const job of Object.values(wf.jobs ?? {}))
    for (const s of job.steps ?? []) {
      if (!s.run) continue;
      for (const m of s.run.matchAll(/\$\{\{(.*?)\}\}/g)) {
        const e = m[1];
        if (SEGURA.test(e)) continue;
        // Un input booleano solo produce true/false o una constante del propio workflow ('--partidos').
        const refs = [...e.matchAll(/inputs\.(\w+)/g)].map((r) => r[1]);
        const soloBooleanos = refs.length > 0 && refs.every((r) => inputs[r]?.type === "boolean") && !/format\(|github\.event\.(?!pull_request\.number|schedule)|steps\./.test(e);
        if (soloBooleanos) continue;
        malas.push(`${s.name ?? s.run.slice(0, 40)}: \${{${e}}}`);
      }
    }
  return malas;
}

describe("REQ-11279: sin inyección de expresiones en los `run:` de los workflows", () => {
  it("REQ-11279: el detector marca un input de texto pegado en el script y acepta la forma con env", () => {
    const mala: Wf = { on: { workflow_dispatch: { inputs: { ruta: { type: "string" } } } }, jobs: { j: { steps: [{ name: "x", run: 'echo "${{ inputs.ruta }}"' }] } } };
    const buena: Wf = { on: { workflow_dispatch: { inputs: { ruta: { type: "string" } } } }, jobs: { j: { steps: [{ name: "x", run: 'echo "$RUTA"' }] } } };
    const lote: Wf = { on: { workflow_dispatch: { inputs: { lote: { type: "string" } } } }, jobs: { j: { steps: [{ run: "x ${{ inputs.lote && format('--lote {0}', inputs.lote) || '' }}" }] } } };
    expect(expresionesInseguras(mala)).toHaveLength(1);
    expect(expresionesInseguras(buena)).toEqual([]);
    expect(expresionesInseguras(lote)).toHaveLength(1);
  });

  it("REQ-11279: ningún workflow del repo pega texto libre dentro de `run:`", () => {
    const hallazgos = readdirSync(DIR)
      .filter((f) => /\.ya?ml$/.test(f))
      .flatMap((f) => expresionesInseguras(parse(readFileSync(`${DIR}/${f}`, "utf8")) as Wf).map((x) => `${f} · ${x}`));
    expect(hallazgos).toEqual([]);
  });
});

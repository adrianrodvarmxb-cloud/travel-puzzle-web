// REQ-11232: blindaje de la publicación diaria en los workflows (reintentos y guardia sin depender de Claude).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const guias = readFileSync(".github/workflows/guias-ciudad.yml", "utf8");
const blog = readFileSync(".github/workflows/blog-diario.yml", "utf8");
const guardia = readFileSync(".github/workflows/guardia-publicacion.yml", "utf8");
const reserva = readFileSync(".github/workflows/reserva-contenido.yml", "utf8");

describe("REQ-11232: publicación diaria a prueba de fallas pasajeras", () => {
  for (const [nombre, wf] of [["guías", guias], ["blog", blog]] as const) {
    it(`REQ-11232: ${nombre} repite el humo COMPLETO una vez y solo publica si una corrida entera sale verde`, () => {
      expect(wf).toMatch(/npx tsx src\/scripts\/smoke\.ts "\$PREVIEW" && exit 0\n[\s\S]*sleep 90\n[\s\S]*npx tsx src\/scripts\/smoke\.ts "\$PREVIEW"\n/);
      expect(wf).toContain("--retry 4 --retry-delay 15 --retry-all-errors");
    });
    it(`REQ-11232: ${nombre} repite la suite una vez y reintenta el merge ante «Base branch was modified»`, () => {
      expect(wf).toContain('npx vitest run || { echo "::warning::La suite falló; se repite una vez (REQ-11232)."; npx vitest run; }');
      expect(wf).toMatch(/for i in 1 2 3 4 5 6; do\n\s+if r=\$\(gh api -X PUT "repos\/\$REPO\/pulls\/[^\n]*merge_method=squash -f sha=/);
    });
  }

  it("REQ-11232: las guías esperan el deploy con esperar-deploy.ts (no se rinden ante un «cancelled»)", () => {
    expect(guias).toContain('npx tsx src/scripts/esperar-deploy.ts "${{ steps.merge.outputs.sha }}"');
    expect(guias).not.toMatch(/completed\*\) echo/);
  });

  it("REQ-11232: la guardia corre en GitHub Actions 3 veces por la tarde-noche (CDMX) y no depende de Claude", () => {
    for (const c of ['"30 0 * * *"', '"30 2 * * *"', '"30 4 * * *"']) expect(guardia).toContain(c);
    expect(guardia).toContain("guardia-publicacion.ts revisar --reserva reserva");
    expect(guardia).toContain("actions: write");
    expect(guardia).not.toMatch(/git push/);
  });

  it("REQ-11400: solo la corrida lanzada a mano pasa --manual; los turnos programados respetan su horario", () => {
    expect(guardia).toContain("github.event_name == 'workflow_dispatch' && '--manual'");
    expect(guardia).toContain("$SECO $ULTIMO $MANUAL");
  });

  it("REQ-11232: la reserva vive en la rama de datos reserva/contenido, nunca en main", () => {
    expect(reserva).toContain("git push -q origin HEAD:refs/heads/reserva/contenido");
    expect(reserva).not.toMatch(/git push[^\n]*(\bmain\b|--force|-f\b)/);
    expect(reserva).toContain("guardia-publicacion.ts guardar");
    // REQ-11232 (12 dic, run 48991426454): la rama nace vacía con worktree --orphan, sin `git rm -r .` sobre los archivos de main.
    expect(reserva).toContain("git worktree add -q --orphan -b reserva-tmp reserva-wt");
    expect(reserva).not.toContain("git rm -rq .");
  });
});

/**
 * REQ-11447 + REQ-11714: ciudades guardadas en la reserva de guías (rama reserva/contenido), para los CLI guias-tema.ts y guias-ciudad.ts.
 * Con GITHUB_TOKEN/GH_TOKEN va con credencial; sin token, se intenta con `gh api` (sesiones de Claude). null = no se pudo leer.
 */
import { execFileSync } from "node:child_process";
import { reserveCitiesFromGitHub } from "../destinations/guias-run";

export async function leerReserva(): Promise<string[] | null> {
  const repo = process.env.GITHUB_REPOSITORY || "adrianrodvarmxb-cloud/travel-puzzle-web";
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const porGh = async (u: string) => {
    try {
      const out = execFileSync("gh", ["api", u.replace("https://api.github.com/", "")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      return { ok: true, status: 200, text: async () => out };
    } catch (e) {
      const msg = String((e as { stderr?: string }).stderr ?? "");
      return { ok: false, status: /HTTP 404/.test(msg) ? 404 : 503, text: async () => "" };
    }
  };
  const conGh = !token && (() => { try { execFileSync("gh", ["--version"], { stdio: "ignore" }); return true; } catch { return false; } })();
  return reserveCitiesFromGitHub(repo,
    token ? (u) => fetch(u, { headers: { "user-agent": "travel-puzzle-guias", Authorization: `Bearer ${token}` } })
      : conGh ? porGh : (u) => fetch(u, { headers: { "user-agent": "travel-puzzle-guias" } }),
    console.error, { autenticado: Boolean(token) || conGh });
}

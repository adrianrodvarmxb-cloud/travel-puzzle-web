/**
 * REQ-11907: CLI de redes-encuesta.yml. Publica una vez la invitación aprobada a la encuesta en las redes pedidas.
 *   npx tsx src/scripts/redes-encuesta.ts facebook,linkedin
 */
import { readFileSync } from "node:fs";
import { expandirWrangler } from "@/site/lib/banderas";
import { historialD1 } from "../redes/historial-d1";
import { redesConfig } from "../redes/lib/api";
import { piezaEncuesta, soloRedes } from "../redes/lib/encuesta";
import { runRedes } from "../redes/run";
import { wranglerVars } from "../site/lib/pages";

(async () => {
  const sitio = (process.env.SITE_URL || "https://travelpuzzle.com.mx").replace(/\/+$/, "");
  const config = redesConfig(wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8"))), process.env as Record<string, string | undefined>);
  const r = await runRedes({ suelta: piezaEncuesta(sitio), siteUrl: sitio, config: soloRedes(config, process.argv[2] ?? ""), fetch: (u, init) => fetch(u, init), historial: historialD1("encuesta-2027"), espera: { intentos: 1, pausaMs: 0 } });
  for (const x of r.resultados) console.log(`${x.red}: ${x.estado} — ${x.detalle}`);
  if (r.resultados.some((x) => x.estado === "fallo")) process.exit(1);
})();

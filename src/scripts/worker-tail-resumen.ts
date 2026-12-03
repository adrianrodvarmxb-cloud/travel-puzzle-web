/**
 * REQ-10956 (INC-030): resume el registro en vivo del Worker que dejó `wrangler tail --format json` durante el deploy.
 * Uso: npx tsx src/scripts/worker-tail-resumen.ts <archivo.jsonl>   → imprime solo 5xx, excepciones y avisos «[cache]»
 * (hora, estado, método, ruta y cf-ray; nunca la IP ni las cabeceras del visitante: el crudo no sale del runner).
 */
import { existsSync, readFileSync } from "node:fs";
import { splitTailEvents, tailHighlights } from "../ops/lib/worker-tail";

const file = process.argv[2];
if (!file || !existsSync(file)) { console.log(`Sin registro del Worker (${file ?? "sin archivo"}).`); process.exit(0); }
// REQ-10956: wrangler escribe cada evento con sangría; se junta objeto por objeto antes de resumir.
const lines = splitTailEvents(readFileSync(file, "utf8"));
const events = lines.filter((l) => l.startsWith("{")).length;
const marks = tailHighlights(lines);
console.log(`Registro del Worker: ${events} eventos; ${marks.length} líneas con 5xx, excepción o aviso [cache].`);
for (const m of marks) console.log(m);

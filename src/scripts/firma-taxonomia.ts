/** REQ-10676: reescribe src/taxonomy/lib/reglas-firma.ts con la firma actual de las reglas del clasificador. */
import { writeFileSync } from "node:fs";
import { calcularFirmaReglas } from "../taxonomy/reglas-firma-fs";

const firma = calcularFirmaReglas();
writeFileSync("src/taxonomy/lib/reglas-firma.ts", `/**
 * REQ-10676: firma del código y los datos del clasificador. NO se edita a mano: \`npx tsx src/scripts/firma-taxonomia.ts\`.
 * Cambiar una regla cambia la firma; al publicarse, la clasificación guardada (0046) se recalcula sola.
 */
export const REGLAS_FIRMA = "${firma}";
`);
console.log(`REGLAS_FIRMA = ${firma}`);

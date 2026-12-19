/**
 * REQ-11157: desglose exacto por ola. Solo lectura de `docs/requisitos.md` y `wrangler.jsonc`.
 * Uso: npx tsx src/scripts/avance-por-ola.ts  (escribe docs/avance-por-ola.md)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { celdas } from "../ops/lib/requisitos-evidencia";
import { armarAvance, type FilaAvance } from "../ops/lib/avance-por-ola";
import { estaCerrado, motivo } from "./dependencias-detenidas";

import { expandirWrangler } from "@/site/lib/banderas";
const filas: FilaAvance[] = [];
for (const l of readFileSync("docs/requisitos.md", "utf8").split("\n")) {
  if (!l.startsWith("| REQ-")) continue;
  const p = celdas(l);
  if (p.length < 4) continue;
  const tipo = /^(CÓDIGO|BANDERA|DEFINICIÓN|VALIDACIÓN|TAREA-PO|DATOS|TAREA|PRUEBA)\b/.exec(p[1])?.[1] ?? "(tabla vieja)";
  filas.push({ id: p[0], tipo, estado: p[p.length - 1], texto: l, responsable: p.length >= 6 ? p[3] : "" });
}
const banderas: Record<string, string> = {};
for (const m of expandirWrangler(readFileSync("wrangler.jsonc", "utf8")).matchAll(/"([A-Z][A-Z0-9_]+)":\s*"([^"]*)"/g)) banderas[m[1]] = m[2];

const hoy = new Date().toLocaleDateString("es-MX", { timeZone: "America/Mexico_City", day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-");
writeFileSync("docs/avance-por-ola.md", armarAvance(filas, { estaCerrado, motivo: (e, t) => motivo(e, t), banderas }, hoy));
console.log("docs/avance-por-ola.md escrito");

/**
 * REQ-10676: calcula la firma del código y los datos del clasificador (src/taxonomy/lib, data y schemas, sin pruebas).
 * Si cambia alguna regla, la firma cambia, la prueba `reglas-firma.test.ts` pide actualizar REGLAS_FIRMA
 * (`npx tsx src/scripts/firma-taxonomia.ts`) y, al publicarse, la versión guardada deja de coincidir: se recalcula.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fnv1a } from "./lib/stored";

const CARPETAS = ["src/taxonomy/lib", "src/taxonomy/data", "src/taxonomy/schemas"];
const EXCLUIR = /(\.test\.ts$|reglas-firma\.ts$)/;

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : /\.(ts|json)$/.test(n) && !EXCLUIR.test(n) ? [p] : [];
  });
}

// REQ-10676 / REQ-11444
export function calcularFirmaReglas(root = "."): string {
  const lista = CARPETAS.flatMap((c) => archivos(join(root, c))).map((p) => relative(root, p).split("\\").join("/")).sort();
  return fnv1a(lista.map((p) => `${p}\n${readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n")}`).join("\n\u0000\n"));
}

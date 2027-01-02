// REQ-12545: candado de publicación. Arma el paquete como se subiría, SIN subirlo (--dry-run), y lo revisa.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { revisarPaquete } from "../ops/lib/bundle-memoria";

const dir = mkdtempSync(join(tmpdir(), "paquete-"));
execFileSync("npx", ["wrangler", "deploy", "--dry-run", "--outdir", dir], { stdio: "inherit" });
const codigo = readFileSync(join(dir, "worker.js"), "utf8");
const motivos = revisarPaquete(codigo);
console.log(motivos.length ? motivos.map((m) => `::error::${m}`).join("\n") : `revisar-paquete: ${codigo.length} caracteres, ninguno de 2 bytes`);
process.exitCode = motivos.length ? 1 : 0;

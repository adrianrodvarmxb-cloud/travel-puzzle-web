// REQ-12545: corre entre `opennextjs-cloudflare build` y la publicación.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compactarCodigo } from "../ops/lib/bundle-memoria";

let archivos = 0;
for (const ruta of readdirSync(".open-next", { recursive: true, encoding: "utf8" })) {
  // assets son del navegador: no entran al Worker.
  if (ruta.startsWith("assets") || !/\.[mc]?js$/.test(ruta)) continue;
  const archivo = join(".open-next", ruta);
  if (!statSync(archivo).isFile()) continue;
  const antes = readFileSync(archivo, "utf8");
  const despues = compactarCodigo(antes);
  if (despues === antes) continue;
  writeFileSync(archivo, despues);
  archivos += 1;
}
console.log(`empaquetar-worker: ${archivos} archivos compactados`);

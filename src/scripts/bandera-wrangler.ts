// REQ-11684: lee o cambia una bandera de wrangler.jsonc a través de FLAGS (o de su variable suelta), para los workflows.
// Uso: npx tsx src/scripts/bandera-wrangler.ts leer NOMBRE        → imprime el valor (vacío si no existe)
//      npx tsx src/scripts/bandera-wrangler.ts poner NOMBRE VALOR → lo cambia en la copia de trabajo y lo comprueba
import { readFileSync, writeFileSync } from "node:fs";
import { leerBanderaWrangler, ponerBanderaWrangler } from "../site/lib/banderas";

const [accion, nombre, valor] = process.argv.slice(2);
const ruta = "wrangler.jsonc";
const texto = readFileSync(ruta, "utf8");
if (accion === "leer" && nombre) {
  process.stdout.write(leerBanderaWrangler(texto, nombre) ?? "");
} else if (accion === "poner" && nombre && valor !== undefined) {
  const nuevo = ponerBanderaWrangler(texto, nombre, valor);
  if (leerBanderaWrangler(nuevo, nombre) !== valor) throw new Error(`${nombre} no quedó en ${valor}`);
  writeFileSync(ruta, nuevo);
  console.log(`${nombre} = ${valor} en ${ruta} (solo esta copia de trabajo)`);
} else {
  console.error("Uso: bandera-wrangler.ts leer NOMBRE | poner NOMBRE VALOR");
  process.exit(1);
}

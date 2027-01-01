// REQ-155 (INC-006): arma el archivo JSON de secretos para `opennextjs-cloudflare upload --secrets-file`.
// Uso (en el workflow): npx tsx src/scripts/worker-secrets.ts <ruta-del-archivo>
// Nunca imprime valores: solo nombres. Los valores generados se enmascaran en el log de GitHub.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { armarSecretos, clavesCompartidasQueFaltan, llaveAvisosQueFalta, nombresDeSecretos } from "../ops/lib/worker-secrets";

const ruta = process.argv[2];
if (!ruta) {
  console.error("Uso: worker-secrets.ts <ruta-del-archivo>");
  process.exit(1);
}

const lista = execFileSync("npx", ["wrangler", "secret", "list", "--format", "json"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
});
const existentes = nombresDeSecretos(lista);

const { secretos, generados } = armarSecretos({
  env: process.env,
  existentes,
  generar: () => randomBytes(32).toString("base64"),
});
for (const n of generados) console.log(`::add-mask::${secretos[n]}`);

// REQ-188: llaves compartidas (p. ej. AGENTE_TOKEN ↔ CATALOGO_TRAVEL_PUZZLE de mila-zoefel). Primero allá; si falla, no viaja aquí.
for (const c of clavesCompartidasQueFaltan({ existentes, generar: () => randomBytes(32).toString("hex") })) {
  console.log(`::add-mask::${c.valor}`);
  try {
    execFileSync("npx", ["wrangler", "secret", "put", c.comoSeLlamaAlla, "--name", c.worker], { input: c.valor, stdio: ["pipe", "ignore", "inherit"] });
    secretos[c.nombre] = c.valor;
    generados.push(c.nombre);
    console.log(`Llave compartida ${c.nombre} creada (también en ${c.worker} como ${c.comoSeLlamaAlla}).`);
  } catch {
    console.log(`::warning::No se pudo cargar ${c.comoSeLlamaAlla} en ${c.worker}; ${c.nombre} queda para la próxima publicación.`);
  }
}

// REQ-12520
for (const [n, v] of Object.entries(llaveAvisosQueFalta(existentes))) {
  console.log(`::add-mask::${v}`);
  secretos[n] = v;
  generados.push(n);
}

writeFileSync(ruta, JSON.stringify(secretos), { mode: 0o600 });
console.log(`Secretos existentes en el Worker: ${existentes.join(", ") || "(ninguno)"}`);
console.log(`Secretos que viajan con la versión: ${Object.keys(secretos).join(", ")}`);
if (generados.length) console.log(`Generados por primera vez: ${generados.join(", ")}`);

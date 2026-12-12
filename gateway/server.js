// Pasarela de reservas de Travel Puzzle.
// Corre en el servidor de Namecheap (cPanel → Setup Node.js App) para que las
// llamadas a Freetour salgan desde la IP registrada. Sin dependencias externas.
//
// Variables (en cPanel o en gateway/.env):
//   GATEWAY_SECRET           secreto compartido con el sitio (obligatorio)
//   FREETOUR_EMAIL           usuario de la API de Freetour (obligatorio)
//   FREETOUR_PASSWORD        contraseña de la API de Freetour (obligatorio)
//   FREETOUR_BASE_URL        por defecto producción v.2.0
//   FREETOUR_API_VERSION     2.0 (por defecto) | 2.1 | 2.2 — REQ-062; quitarla = regresar a 2.0
//   FREETOUR_LOCAL_ADDRESS   IP de salida registrada en Freetour (obligatorio; 66.29.153.81)
//   TANGOL_EMAIL, TANGOL_CLAVE  acceso a la API de Tangol (opcionales, van juntos; REQ-1551). Sale por la misma IP.
//   TANGOL_BASE_URL          por defecto https://tangolapi.tangol.com
//   TANGOL_RESELLER_ID       ResellerId de MakeBooking (REQ-11292); sin ella, el código de cliente (TANGOL_CLAVE)
//   TANGOL_BOOKING_LIVE      "true" = reservas reales en Tangol (REQ-10558); sin ella todo va con ModoTest
//   PORT                     lo pone cPanel
// REQ-11131: version.txt (lo escribe el workflow «Pasarela a cPanel» con el commit) sale en GET /health.
import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { handleRequest } from "./lib/handler.js";
import { createFreetourClient } from "./lib/freetour.js";
import { createFileStore } from "./lib/dedupe-store.js";
import { createDedupe } from "./lib/dedupe.js";
import { checkConfig } from "./lib/config.js";
import { resolveBaseUrl } from "./lib/api-version.js";
import { createTangolClient } from "./lib/tangol.js";

const MAX_BODY = 32 * 1024;
const here = dirname(fileURLToPath(import.meta.url));
const versionFile = join(here, "version.txt");
const version = existsSync(versionFile) ? readFileSync(versionFile, "utf8").trim() : undefined; // REQ-11131

// .env opcional junto a este archivo (no sobreescribe variables ya definidas)
const envFile = join(here, ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const problems = checkConfig(process.env);
if (problems.length) {
  console.error(`[pasarela] no arranca: ${problems.join("; ")}`);
  process.exit(1);
}

const freetour = createFreetourClient({
  baseUrl: resolveBaseUrl(process.env), // REQ-062
  email: process.env.FREETOUR_EMAIL,
  password: process.env.FREETOUR_PASSWORD,
  localAddress: process.env.FREETOUR_LOCAL_ADDRESS,
});
// REQ-1551: Tangol solo si tiene sus variables; sin ellas /tangol responde 503 y Freetour sigue igual.
const tangol = process.env.TANGOL_EMAIL && process.env.TANGOL_CLAVE
  ? createTangolClient({
      baseUrl: process.env.TANGOL_BASE_URL || "https://tangolapi.tangol.com",
      email: process.env.TANGOL_EMAIL,
      clave: process.env.TANGOL_CLAVE,
      localAddress: process.env.FREETOUR_LOCAL_ADDRESS,
    })
  : null;
// REQ-11058: el dedupe se guarda en archivo (DEDUPE_FILE o tmp/dedupe.json junto a la app) y sobrevive reinicios.
const dedupe = createDedupe({ store: createFileStore(process.env.DEDUPE_FILE || new URL("./tmp/dedupe.json", import.meta.url).pathname) });

const log = (event, data) => console.log(JSON.stringify({ t: new Date().toISOString(), event, ...data }));

const server = http.createServer((req, res) => {
  let body = "";
  let tooBig = false;
  req.setEncoding("utf8");
  req.on("data", (chunk) => {
    body += chunk;
    if (body.length > MAX_BODY) { tooBig = true; req.destroy(); }
  });
  req.on("end", async () => {
    if (tooBig) return;
    // cPanel puede montar la app bajo una ruta (p. ej. /pasarela); solo cuenta el final.
    const path = new URL(req.url, "http://x").pathname.replace(/\/+$/, "").replace(/^.*(\/health|\/freetour|\/tangol)$/, "$1");
    const out = await handleRequest(
      { method: req.method, path, headers: req.headers, body },
      { secret: process.env.GATEWAY_SECRET, now: Date.now, freetour, tangol, log, dedupe, tangolBookingLive: process.env.TANGOL_BOOKING_LIVE === "true", tangolResellerId: process.env.TANGOL_RESELLER_ID || process.env.TANGOL_CLAVE, version } // REQ-10558, REQ-11131, REQ-11292
    );
    res.writeHead(out.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(out.json));
  });
});

server.listen(process.env.PORT || 3000, () => log("inicio", { port: process.env.PORT || 3000 }));

// REQ-3487: corrida «Tipos de Tangol (solo lectura)». Dado el workflow, cuando se dispara, entonces no escribe en la base,
// ni en R2, ni en el repo, y la clave nunca se imprime. Caracterización: lee el workflow y corre el script de verdad
// contra una pasarela local (127.0.0.1), sin tocar Tangol ni la pasarela real.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const WF = readFileSync(".github/workflows/tipos-tangol.yml", "utf8");
// Lo que corre (sin las líneas de comentario, que describen la regla con las mismas palabras).
const WF_CODIGO = WF.split("\n").filter((l) => !/^\s*#/.test(l)).map((l) => l.replace(/\s#\s.*$/, "")).join("\n");
// Código de los scripts sin comentarios (los comentarios nombran la regla: «ni base, ni R2»).
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/\s.*$/gm, "");
const SCRIPT = sinComentarios(readFileSync("src/scripts/tipos-tangol.ts", "utf8"));
const FORMA = sinComentarios(readFileSync("src/scripts/forma-detalles-tangol.ts", "utf8"));
// Escrituras prohibidas: base (D1/Prisma), R2 y repo.
const ESCRIBE_WF = /wrangler|d1 execute|\br2\b|aws s3|rclone|git (push|commit|add)|gh (pr|api -X (POST|PUT|PATCH|DELETE))|contents:\s*write/i;
const ESCRIBE_TS = /node:fs|from "fs"|writeFile|appendFile|mkdir|prisma|getD1|\bR2\b|\.put\(|INSERT |UPDATE |DELETE |makeBooking|cancelBooking/;

describe("REQ-3487: Tipos de Tangol, corrida de solo lectura", () => {
  it("REQ-3487: el workflow solo se dispara a mano, con permisos de solo lectura, sin escribir en base, R2 ni repo, y sin imprimir la clave", () => {
    const on = WF.slice(WF.indexOf("\non:"), WF.indexOf("\npermissions:"));
    expect(on).toMatch(/workflow_dispatch:/);
    expect(on).not.toMatch(/\b(push|pull_request|schedule|workflow_run|repository_dispatch):/);
    const permisos = WF.slice(WF.indexOf("\npermissions:"), WF.indexOf("\njobs:"));
    expect(permisos.trim().split("\n").map((l) => l.trim())).toEqual(["permissions:", "contents: read"]);
    expect(WF_CODIGO).not.toMatch(ESCRIBE_WF);
    // La salida solo va al archivo temporal del runner y al resumen de la corrida.
    const destinos = [...WF_CODIGO.matchAll(/>>?\s*"?\$?(\S+?)"?(\s|$)/g)].map((m) => m[1]);
    expect(destinos.length).toBeGreaterThan(0);
    expect([...new Set(destinos)]).toEqual(["GITHUB_STEP_SUMMARY"]);
    expect(WF_CODIGO).toMatch(/\| tee "\$RUNNER_TEMP\/tipos\.txt"/);
    // La clave solo entra como variable de entorno y nunca se imprime: ningún echo/print la muestra.
    expect([...new Set([...WF.matchAll(/secrets\.(\w+)/g)].map((m) => m[1]))]).toEqual(["GATEWAY_SECRET"]);
    for (const l of WF.split("\n").filter((x) => /echo|printf|cat /.test(x))) expect(l).not.toMatch(/\$\{?GATEWAY_SECRET\}?"?\s*($|[;|>])|\$\{\{\s*secrets/);
    expect(WF).toMatch(/if \[ -z "\$GATEWAY_SECRET" \]; then echo "NO HAY GATEWAY_SECRET en los secretos del repo\."; exit 1; fi/);
    // Los dos scripts que corre son de lectura y no escriben nada.
    expect(WF).toMatch(/npx tsx src\/scripts\/tipos-tangol\.ts/);
    expect(WF).toMatch(/npx tsx src\/scripts\/forma-detalles-tangol\.ts/);
    for (const s of [SCRIPT, FORMA]) {
      expect(s).not.toMatch(ESCRIBE_TS);
      // Nombrar la variable en un aviso está bien; imprimir su valor, no.
      expect(s).not.toMatch(/console\.\w+\([^)]*(\$\{\s*GATEWAY_SECRET|[(,+]\s*GATEWAY_SECRET)/);
    }
  });

  it("REQ-3487: el script pide solo lecturas (países → destinos → lista de tours) por la pasarela firmada y nunca imprime ni envía la clave", async () => {
    const SECRETO = "clave-de-prueba-req3487-no-real";
    const ops: string[] = [];
    const cabeceras: string[] = [];
    const server = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => { body += c; });
      req.on("end", () => {
        cabeceras.push(JSON.stringify(req.headers), body);
        const { op } = JSON.parse(body) as { op: string };
        ops.push(`${req.method} ${req.url} ${op}`);
        const r: Record<string, unknown> = {
          getCountries: { ListCountries: [{ IsoCode: "AR", Description: "Argentina", ToursQty: 2 }] },
          getDestinations: { ListDestinations: [{ Id: 7, Description: "Buenos Aires", CountryCode: "AR", ToursQty: 2 }] },
          getTourList: { ListTours: [
            { TourId: 1, Name: "City tour", LanguageCode: 0, Currency: 0, MinRate: 10, TypeCode: "CT", SubTypeCode: "A", TourType: 1 },
            { TourId: 2, Name: "Tango", LanguageCode: 0, Currency: 0, MinRate: 20, TypeCode: "SH", SubTypeCode: "B", TourType: 2 },
          ] },
        };
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(r[op] ?? {}));
      });
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const { port } = server.address() as AddressInfo;
    try {
      const salida = await new Promise<{ code: number | null; out: string }>((ok) => {
        const env: Record<string, string | undefined> = { ...process.env, GATEWAY_URL: `http://127.0.0.1:${port}`, GATEWAY_SECRET: SECRETO, NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1", NODE_USE_ENV_PROXY: "" };
        const p = spawn("npx", ["tsx", "src/scripts/tipos-tangol.ts", "5"], { env: env as NodeJS.ProcessEnv });
        let out = "";
        p.stdout.on("data", (d: Buffer) => { out += d; });
        p.stderr.on("data", (d: Buffer) => { out += d; });
        p.on("close", (code: number | null) => ok({ code, out }));
      });
      expect(salida.code, salida.out).toBe(0);
      expect(salida.out).toMatch(/Destinos leídos: 1 — tours: 2 — llamadas con error: 0/);
      // Solo las tres lecturas, en orden, por POST /tangol de la pasarela.
      expect(ops).toEqual(["POST /tangol getCountries", "POST /tangol getDestinations", "POST /tangol getTourList"]);
      // La clave no sale en la salida (resumen de la corrida) ni viaja en la petición: solo la firma.
      expect(salida.out).not.toContain(SECRETO);
      expect(cabeceras.join("\n")).not.toContain(SECRETO);
      expect(cabeceras[0]).toMatch(/"x-tp-signature":"[^"]+"/);
    } finally {
      await new Promise<void>((ok) => server.close(() => ok()));
    }
  }, 60_000);
});

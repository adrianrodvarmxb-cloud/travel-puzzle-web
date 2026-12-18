import { describe, expect, it } from "vitest";
import { tailHighlights } from "./worker-tail";

// REQ-10956 (INC-030): del registro en vivo del Worker (`wrangler tail --format json`, una línea por evento) solo
// interesan las peticiones con 5xx, las que acabaron en excepción y los avisos de la caché («[cache] …»).
const ev = (o: Record<string, unknown>) => JSON.stringify(o);
const ok = ev({ outcome: "ok", event: { request: { url: "https://travelpuzzle.com.mx/", method: "GET" }, response: { status: 200 } }, logs: [], exceptions: [], eventTimestamp: 1764740000000 });
const en503 = ev({ outcome: "ok", event: { request: { url: "https://travelpuzzle.com.mx/en", method: "GET", headers: { "cf-ray": "9a1-MIA" } }, response: { status: 503 } }, logs: [], exceptions: [], eventTimestamp: 1796276001000 });
const cacheWarn = ev({ outcome: "ok", event: { request: { url: "https://travelpuzzle.com.mx/en", method: "GET" }, response: { status: 200 } }, logs: [{ level: "warn", message: ["[cache] renovación de /en → 503; se queda la copia de respaldo"], timestamp: 1764740002000 }], exceptions: [], eventTimestamp: 1764740002000 });
const exc = ev({ outcome: "exception", event: { request: { url: "https://travelpuzzle.com.mx/tours", method: "GET" }, response: null }, logs: [], exceptions: [{ name: "TypeError", message: "x is not a function" }], eventTimestamp: 1764740003000 });

describe("REQ-10956: resumen del registro en vivo del Worker", () => {
  it("REQ-10956: deja fuera las peticiones 200 sin avisos y se queda con 5xx, excepciones y «[cache]»", () => {
    const out = tailHighlights([ok, en503, cacheWarn, exc]);
    expect(out).toHaveLength(3);
    expect(out[0]).toContain("503 GET /en");
    expect(out[0]).toContain("cf-ray=9a1-MIA");
    expect(out[1]).toContain("[cache] renovación de /en → 503");
    expect(out[2]).toContain("exception");
    expect(out[2]).toContain("TypeError: x is not a function");
  });
  it("REQ-10956: cada línea lleva la hora UTC del evento para cruzarla con el humo", () => {
    expect(tailHighlights([en503])[0]).toMatch(/^2026-12-03T05:33:21Z /);
  });
  it("REQ-10956: una línea que no es JSON (aviso de wrangler) no tumba el resumen: se conserva tal cual", () => {
    expect(tailHighlights(["Successfully created tail, expires at …", ""])).toEqual(["Successfully created tail, expires at …"]);
  });
});

// REQ-10956 (deploy 47072007001, 3-12-2026): `wrangler tail --format json` escribe cada evento CON SANGRÍA (varias
// líneas por objeto); leído línea por línea el resumen tomaba cada línea suelta como «aviso» (133,014 líneas de 1,138
// eventos). Además el registro crudo lleva `cf-connecting-ip` y `accept-language` de visitantes reales: en un repo público
// nunca viaja al artefacto; solo el resumen (hora, estado, método, ruta, cf-ray, avisos [cache]).
import { splitTailEvents } from "./worker-tail";

describe("REQ-10956: registro con sangría y sin datos de visitantes", () => {
  const pretty = [
    "Successfully created tail, expires at 2026-12-03T15:00:00Z",
    "{",
    '  "outcome": "ok",',
    '  "eventTimestamp": 1796276001000,',
    '  "logs": [],',
    '  "exceptions": [],',
    '  "event": {',
    '    "request": {',
    '      "url": "https://travelpuzzle.com.mx/en",',
    '      "method": "GET",',
    '      "headers": {',
    '        "cf-connecting-ip": "203.0.113.9",',
    '        "cf-ray": "a641-SJC"',
    "      }",
    "    },",
    '    "response": {',
    '      "status": 503',
    "    }",
    "  }",
    "}",
    "{",
    '  "outcome": "ok",',
    '  "event": { "request": { "url": "https://travelpuzzle.com.mx/", "method": "GET" }, "response": { "status": 200 } },',
    '  "logs": []',
    "}",
  ];
  it("REQ-10956: junta las líneas de cada objeto con sangría en un evento y conserva los avisos de wrangler", () => {
    const parts = splitTailEvents(pretty.join("\n"));
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe("Successfully created tail, expires at 2026-12-03T15:00:00Z");
    expect(JSON.parse(parts[1]).event.response.status).toBe(503);
    expect(JSON.parse(parts[2]).event.response.status).toBe(200);
  });
  it("REQ-10956: el resumen del registro con sangría cuenta 1 línea por 503 y nunca copia la IP del visitante", () => {
    const out = tailHighlights(splitTailEvents(pretty.join("\n")));
    expect(out).toEqual(["Successfully created tail, expires at 2026-12-03T15:00:00Z", "2026-12-03T05:33:21Z 503 GET /en cf-ray=a641-SJC"]);
    expect(out.join("\n")).not.toContain("203.0.113.9");
  });
  it("REQ-10956: un registro de una línea por evento sigue igual", () => {
    const one = '{"outcome":"ok","event":{"request":{"url":"https://travelpuzzle.com.mx/en","method":"GET"},"response":{"status":503}},"logs":[],"eventTimestamp":1796276001000}';
    expect(splitTailEvents(`${one}\n${one}\n`)).toEqual([one, one]);
  });
});

// REQ-10956 (deploy 50145104415, 17-12-2026): el humo previo dio 1101 «Worker threw exception» intermitentes y el resumen
// no traía ni la excepción ni el stack. Se agrega: el `console.error` del Worker (donde Next.js deja el stack) y el
// motivo de la salida (exceededMemory, exceededCpu) con su ruta.
describe("REQ-10956: errores con stack y salidas por tope de recursos", () => {
  const errLog = ev({ outcome: "ok", event: { request: { url: "https://v1-travel-puzzle-web.x.workers.dev/terminos", method: "GET" }, response: { status: 500 } }, logs: [{ level: "error", message: ["Error: D1_ERROR: falla\n    at loadTree (destinations/repository.ts:89)"], timestamp: 1796276001000 }], exceptions: [], eventTimestamp: 1796276001000 });
  const mem = ev({ outcome: "exceededMemory", event: { request: { url: "https://v1-travel-puzzle-web.x.workers.dev/destinos/co/minca", method: "GET" } }, logs: [], exceptions: [], eventTimestamp: 1796276002000 });
  it("REQ-10956: conserva el console.error del Worker (con su stack) junto a su ruta", () => {
    const out = tailHighlights([errLog]);
    expect(out.some((l) => l.includes("GET /terminos: error Error: D1_ERROR: falla") && l.includes("at loadTree"))).toBe(true);
  });
  it("REQ-10956: una salida por tope de memoria o CPU queda con su ruta", () => {
    expect(tailHighlights([mem])).toEqual([expect.stringContaining("exceededMemory GET /destinos/co/minca")]);
  });
  it("REQ-10956: un console.error larguísimo se corta para que el resumen siga legible", () => {
    const largo = ev({ outcome: "ok", event: { request: { url: "https://x/", method: "GET" }, response: { status: 200 } }, logs: [{ level: "error", message: ["E".repeat(5000)] }], exceptions: [], eventTimestamp: 1796276003000 });
    expect(tailHighlights([largo])[0].length).toBeLessThan(1700);
  });
});

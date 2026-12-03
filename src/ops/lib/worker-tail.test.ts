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

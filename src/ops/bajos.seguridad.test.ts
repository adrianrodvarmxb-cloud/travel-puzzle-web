import { describe, it, expect } from "vitest";
import { decodeEntities } from "@/ficha/lib/text";
import { resumenCsp } from "@/ops/lib/csp-report";
import { workerCacheKey } from "@/perf/lib/worker-cache";
import { dropOneWord } from "@/search/lib/suggest";
import { selfCancelMessage } from "@/accounts/lib/self-cancel";

describe("REQ-12267: hallazgos bajos, entradas hostiles", () => {
  it("REQ-12267: un número de entidad fuera de rango no lanza", () => {
    expect(decodeEntities("a&#1114112;b &#65;")).toBe("ab A");
  });
  it("REQ-12267: un reporte CSP no mete renglones en el registro", () => {
    const r = resumenCsp(JSON.stringify({ "csp-report": { "document-uri": "https://x.mx/", "violated-directive": "a\nFALSO", "blocked-uri": "b\r\nc" } }));
    expect(`${r?.directiva}${r?.bloqueado}`).not.toMatch(/[\r\n]/);
  });
  it("REQ-12267: una cookie de idioma inventada no crea otra copia de la página", () => {
    const k = (v: string) => workerCacheKey(new Request("https://travelpuzzle.com.mx/", { headers: { cookie: `preferredLanguage=${v}` } }));
    expect(k("zz")).toBe(k(""));
    expect(k("%65%73")).toBe(k("es"));
  });
  it("REQ-12267: la recuperación de búsqueda no repite el catálogo sin tope", () => {
    expect(dropOneWord(Array.from({ length: 40 }, (_, i) => `p${i}`).join(" ")).length).toBeLessThanOrEqual(8);
  });
  it("REQ-12267: un código de resultado heredado del objeto no es un mensaje", () => {
    expect(selfCancelMessage("toString")).toBeNull();
  });
});

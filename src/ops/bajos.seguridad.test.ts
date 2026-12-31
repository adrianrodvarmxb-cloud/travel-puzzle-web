import { describe, it, expect } from "vitest";
import { decodeEntities } from "@/ficha/lib/text";
import { resumenCsp } from "@/ops/lib/csp-report";
import { workerCacheKey } from "@/perf/lib/worker-cache";
import { dropOneWord } from "@/search/lib/suggest";
import { selfCancelMessage } from "@/accounts/lib/self-cancel";
import { canReview } from "@/reviews/lib/customer-review";
import { CONTACTO } from "@/seo/lib/descripcion-propia";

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

describe("REQ-12267: reseñas y textos publicados", () => {
  it("REQ-12267: sin pagar o con cancelación pedida no se reseña", () => {
    const r = { eventUtcDate: "2026-01-01 10:00:00", eventDate: "2026-01-01 10:00:00" };
    const now = new Date("2026-12-23T00:00:00Z");
    expect(canReview({ ...r, status: "active" }, now)).toBe(true);
    expect(canReview({ ...r, status: "cancel_requested" }, now)).toBe(false);
    expect(canReview({ ...r, status: "active", paymentStatus: "pending" }, now)).toBe(false);
  });
  it("REQ-12267: un texto con enlace, correo o teléfono no se publica", () => {
    for (const t of ["ver www.estafa.com", "escribe a a@b.co", "llama al 55 1234 5678"]) expect(CONTACTO.test(t)).toBe(true);
    expect(CONTACTO.test("Recorrido de 3 horas por el centro, desde 1521.")).toBe(false);
  });
});

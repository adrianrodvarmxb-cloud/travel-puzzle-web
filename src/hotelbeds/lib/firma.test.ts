import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { firmaHotelbeds, hotelbedsHeaders } from "./firma";

describe("firma de Hotelbeds", () => {
  it("REQ-10966: X-Signature = SHA256 hex de apiKey + secret + hora en segundos", async () => {
    const esperado = createHash("sha256").update("llave" + "secreto" + "1766000000").digest("hex");
    expect(await firmaHotelbeds("llave", "secreto", 1766000000)).toBe(esperado);
  });

  it("REQ-10966: cabeceras con Api-key, X-Signature y JSON", async () => {
    const h = await hotelbedsHeaders("llave", "secreto", 1766000000);
    expect(h["Api-key"]).toBe("llave");
    expect(h["X-Signature"]).toMatch(/^[0-9a-f]{64}$/);
    expect(h.Accept).toBe("application/json");
    expect(h["Content-Type"]).toBe("application/json");
  });
});

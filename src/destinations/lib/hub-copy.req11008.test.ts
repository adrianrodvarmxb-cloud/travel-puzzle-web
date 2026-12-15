// REQ-11008 (lote 01). npx vitest run src/destinations/lib/hub-copy.req11008-l01.test.ts
import { describe, expect, it } from "vitest";
import { hubCopy } from "./hub-copy";

// REQ-3488
describe("REQ-3488: «La Primera Pieza» es nombre de marca también en inglés", () => {
  it("REQ-3488: en inglés la colección se queda «La Primera Pieza» y la categoría es «Free Puzzle»", () => {
    const en = hubCopy("en");
    expect(en.freeSection).toBe("Free Puzzle (La Primera Pieza)");
    expect(en.freeSection).not.toMatch(/First Piece/i);
    expect(hubCopy("es").freeSection).toBe("Pieza libre (La Primera Pieza)");
  });
});

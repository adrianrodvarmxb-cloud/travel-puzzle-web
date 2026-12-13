// REQ-11405: textos del formulario de reseña (es/en), sin claves sin resolver. npx vitest run src/components/reviews/ReviewForm.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("REQ-11405: formulario de reseña en español y en inglés", () => {
  it("REQ-11405: ningún texto de la tabla de copia es una clave sin resolver como «{t.algo}» y están los dos idiomas", () => {
    const src = readFileSync("src/components/reviews/ReviewForm.tsx", "utf8");
    const tabla = src.slice(src.indexOf("const COPY"), src.indexOf("} as const;"));
    expect(tabla).not.toMatch(/'\{t\./);
    expect(tabla).toContain("thanks: '¡Gracias por tu reseña!'");
    expect(tabla).toContain("thanks: 'Thank you for your review!'");
  });
});

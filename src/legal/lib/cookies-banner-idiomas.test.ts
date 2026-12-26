import { describe, expect, it } from "vitest";
import { textoBanner, textoBannerConsentimiento } from "./cookies-banner";

describe("Aviso de cookies en los 6 idiomas", () => {
  it("REQ-11928: cada idioma tiene su propio texto y botones", () => {
    for (const f of [textoBanner, textoBannerConsentimiento]) {
      const todos = ["es", "en", "pt", "fr", "de", "it"].map((l) => f(l));
      expect(new Set(todos.map((t) => t.texto)).size).toBe(6);
      for (const t of todos) expect(Object.values(t).every(Boolean)).toBe(true);
    }
    expect(textoBannerConsentimiento("fr").texto).not.toContain("Usamos");
    expect(textoBannerConsentimiento("xx")).toEqual(textoBannerConsentimiento("es"));
  });
});

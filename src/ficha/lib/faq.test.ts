import { describe, expect, it } from "vitest";
import { faqTopics } from "@/help/lib/faq";
import { FAQ_MIN } from "./blocks";
import { fichaEjemplo } from "./fixtures";
import { keyFactsRows } from "./key-facts";
import { faqFor, faqVisible } from "./faq";

const help = (lang: "es" | "en", id: string) => faqTopics(lang).flatMap((t) => t.items).find((i) => i.id === id)!;
/** Una experiencia que cobra un tercero (p. ej. FREETOUR de pago, por su enlace): ahí sí aplican «cómo se paga» y «llegar tarde». */
const cobraTercero = () => {
  const f = fichaEjemplo();
  f.booking = { mode: "calendar", chargedBy: "provider", leadHours: null };
  return f;
};

describe("REQ-10822: preguntas frecuentes de la ficha, por regla y solo con datos reales (REQ-10630)", () => {
  it("REQ-10822 / REQ-11068: la ficha de ejemplo (cobra Travel Puzzle) arma idioma, qué llevar y niños", () => {
    const ids = faqFor(fichaEjemplo()).map((q) => q.id);
    // REQ-10998: sin «cancelación» (ya está completa en Condiciones). REQ-11068 (pedido de ficha M5/F11): sin duración ni
    // punto de encuentro (ya están en Datos clave y en su bloque) y sin «pago» ni «llegar tarde» cuando cobra Travel Puzzle.
    expect(ids).toEqual(["idioma", "que-llevar", "ninos"]);
  });

  it("REQ-10998 (pedido de ficha D3): la cancelación va completa UNA vez (Condiciones) y no se repite como pregunta frecuente", () => {
    const f = fichaEjemplo();
    expect(f.cancellation?.hours).toBeTruthy();
    expect(faqFor(f).some((q) => q.id === "cancelacion" || /cancel/i.test(q.q))).toBe(false);
  });

  it("REQ-10822: sin dato no hay pregunta; nunca «N/D»", () => {
    const f = fichaEjemplo();
    f.cancellation = null; f.facts.durationMinutes = null; f.facts.languages = []; f.whatToBring = []; f.facts.ages = null; f.price = null;
    f.meeting = { kind: "none", title: null };
    const qs = faqFor(f);
    expect(qs).toEqual([]);
    expect(JSON.stringify(faqFor(fichaEjemplo()))).not.toMatch(/N\/D/);
  });

  it("REQ-10822: con menos de tres preguntas el bloque no sale (FAQ_MIN de blocks.ts)", () => {
    const f = fichaEjemplo();
    f.cancellation = null; f.facts.durationMinutes = null; f.facts.languages = []; f.whatToBring = []; f.facts.ages = null; f.price = null;
    f.meeting = { kind: "exact", lat: -50.3, lng: -72.3, title: "Hotel" };
    const qs = faqFor(f);
    expect(qs.length).toBeLessThan(FAQ_MIN);
    expect(faqVisible(qs)).toBe(false);
    expect(faqVisible(faqFor(fichaEjemplo()))).toBe(true);
  });

  it("REQ-10822: el idioma sale del mismo dato que «Datos clave» (y el voucher; REQ-10803)", () => {
    const f = fichaEjemplo();
    const rows = keyFactsRows(f.facts, "es");
    expect(faqFor(f).find((q) => q.id === "idioma")!.a).toContain(rows.find((r) => r.id === "idiomas")!.value);
  });

  it("REQ-10822: «qué llevar» usa la pregunta de /ayuda en español e inglés", () => {
    expect(faqFor(fichaEjemplo()).find((q) => q.id === "que-llevar")!.q).toBe(help("es", "que-llevar").q);
    const f = fichaEjemplo(); f.lang = "en";
    expect(faqFor(f).find((q) => q.id === "que-llevar")!.q).toBe(help("en", "que-llevar").q);
    expect(faqFor(f).find((q) => q.id === "cancelacion")).toBeUndefined(); // REQ-10998 (pedido de ficha D3)
  });

  it("REQ-10822: un free tour usa el texto de propina de /ayuda en lugar del de pago", () => {
    const f = fichaEjemplo();
    f.price = { amount: 0, currency: "EUR", per: "person" };
    f.booking = { mode: "calendar", chargedBy: "none", leadHours: null };
    const qs = faqFor(f);
    expect(qs.find((q) => q.id === "pago")).toBeUndefined();
    expect(qs.find((q) => q.id === "gratis")!.a).toBe(help("es", "gratis").a);
  });

  it("REQ-10822: ninguna pregunta nombra al operador ni trae neto o teléfonos", () => {
    const todo = JSON.stringify([...faqFor(fichaEjemplo()), ...faqFor(cobraTercero())]);
    expect(todo).not.toMatch(/Operador de ejemplo|neto|\+?\d{10,}/);
  });
});

describe("REQ-11068 (pedido de ficha M5 y F11): solo preguntas que aportan algo nuevo y que aplican al tipo de cobro", () => {
  it("REQ-11068: nunca repiten la duración ni el punto de encuentro (ya están en Datos clave y en su bloque)", () => {
    for (const f of [fichaEjemplo(), cobraTercero()]) {
      const ids = faqFor(f).map((q) => q.id);
      expect(ids).not.toContain("duracion");
      expect(ids).not.toContain("punto-de-encuentro");
    }
  });

  it("REQ-11068: «¿Cómo se pagan…?» y «¿Qué pasa si llego tarde…?» solo cuando cobra un tercero (no en lo que cobra Travel Puzzle, p. ej. Perú o Big Bus)", () => {
    const tp = faqFor(fichaEjemplo()).map((q) => q.id);
    expect(tp).not.toContain("pago");
    expect(tp).not.toContain("llegar-tarde");
    const tercero = faqFor(cobraTercero());
    expect(tercero.map((q) => q.id)).toEqual(["idioma", "que-llevar", "ninos", "pago", "llegar-tarde"]);
  });

  it("REQ-11068: el texto dice «experiencias», no «tours»", () => {
    const es = faqFor(cobraTercero());
    expect(es.find((q) => q.id === "pago")!.q).toBe("¿Cómo se pagan las experiencias con costo?");
    expect(JSON.stringify(es)).not.toMatch(/\btours?\b/i);
    const f = cobraTercero(); f.lang = "en";
    expect(faqFor(f).find((q) => q.id === "pago")!.q).toBe("How do I pay for paid experiences?");
    expect(JSON.stringify(faqFor(f))).not.toMatch(/\btours?\b/i);
  });
});

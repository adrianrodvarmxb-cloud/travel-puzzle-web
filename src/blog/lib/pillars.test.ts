import { describe, expect, it } from "vitest";
import { PILLARS, pillarBySlug, commercialHref } from "./pillars";
import { pillarIn } from "./i18n";
import { termConflicts } from "./terms";

describe("pilares del blog (REQ-11268)", () => {
  it("REQ-11268: los 6 pilares de antes siguen igual (solo se suman)", () => {
    expect(PILLARS.filter((p) => ["china", "peru", "colombia", "europa", "mexico", "free-tours"].includes(p.slug)).map((p) => [p.slug, p.term, p.status])).toEqual([
      ["china", "viajar a china desde mexico", "activo"],
      ["peru", "viajar a peru desde mexico", "activo"],
      ["colombia", "viajar a colombia desde mexico", "activo"],
      ["europa", "viajar a europa desde mexico", "activo"],
      ["mexico", "que hacer en la ciudad de mexico", "activo"],
      ["free-tours", "que es un free tour", "bloqueado"],
    ]);
  });

  it("REQ-11268: 10 pilares activos con término único, página comercial por país y versión en inglés", () => {
    const activos = PILLARS.filter((p) => p.status === "activo");
    expect(activos.map((p) => p.slug)).toEqual(expect.arrayContaining(["argentina", "brasil", "chile", "ecuador", "caribe-mexicano"]));
    expect(activos).toHaveLength(10);
    for (const p of PILLARS) {
      const others = PILLARS.filter((x) => x.slug !== p.slug).map((x) => ({ term: x.term, label: x.slug }));
      expect(termConflicts(p.term, others), p.slug).toEqual([]);
      if (p.slug !== "free-tours") expect(pillarIn(p, "en").h1, p.slug).not.toBe(p.h1);
    }
    expect(commercialHref(pillarBySlug("argentina")!, true)).toBe("/destinos/ar");
    expect(commercialHref(pillarBySlug("caribe-mexicano")!, false)).toBe("/tours?search=Canc%C3%BAn");
  });

  it("REQ-11268: ningún pilar dice «gratis» ni nombra al proveedor de free tours", () => {
    for (const p of PILLARS) expect(`${p.name} ${p.h1} ${p.intro} ${p.commercial.label}`, p.slug).not.toMatch(/gratis|freetour/i);
  });
});

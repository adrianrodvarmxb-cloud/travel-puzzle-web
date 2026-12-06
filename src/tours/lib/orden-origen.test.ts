import { describe, it, expect } from "vitest";
import { isNonFreetour, nonFreetourFirst, isOrdenNoFreetourPrimero } from "./orden-origen";

type T = { id: string; providerId?: string | null; kind?: string; city: string; cat: string };
const t = (id: string, providerId: string | null | undefined, city = "cdmx", cat = "free", kind = "tour"): T => ({ id, providerId, kind, city, cat });
const prov = (x: T) => ({ providerId: x.providerId, kind: x.kind });
const group = (x: T) => `${x.city}|${x.cat}`;

describe("REQ-11116: orden no FREETOUR primero (Regla A, REQ-11111)", () => {
  it("REQ-11116: FREETOUR o sin proveedor cuenta como FREETOUR (REQ-831); otro proveedor o viaje propio no", () => {
    expect(isNonFreetour({ providerId: "freetour" })).toBe(false);
    expect(isNonFreetour({ providerId: " FreeTour " })).toBe(false);
    expect(isNonFreetour({ providerId: null })).toBe(false);
    expect(isNonFreetour({})).toBe(false);
    expect(isNonFreetour({ providerId: "tangol" })).toBe(true);
    expect(isNonFreetour({ kind: "own" })).toBe(true);
  });
  it("REQ-11116: dentro de un mismo grupo (ciudad y categoría) los no FREETOUR van primero, con orden estable en cada lado", () => {
    const xs = [t("f1", "freetour"), t("a", "tangol"), t("f2", null), t("b", "bigbus"), t("f3", "freetour")];
    expect(nonFreetourFirst(xs, prov, group).map((x) => x.id)).toEqual(["a", "b", "f1", "f2", "f3"]);
  });
  it("REQ-11116: grupos distintos conservan sus lugares en la lista; solo se reordena dentro de cada grupo", () => {
    const xs = [t("f1", "freetour", "cdmx"), t("p1", "freetour", "cusco"), t("a", "tangol", "cdmx"), t("p2", "inca", "cusco")];
    // posiciones de cdmx: 0 y 2; de cusco: 1 y 3
    expect(nonFreetourFirst(xs, prov, group).map((x) => x.id)).toEqual(["a", "p2", "f1", "p1"]);
    // categorías distintas en la misma ciudad tampoco se mezclan
    const ys = [t("f1", "freetour", "cdmx", "free"), t("x", "tangol", "cdmx", "paid"), t("f2", "freetour", "cdmx", "paid")];
    expect(nonFreetourFirst(ys, prov, group).map((x) => x.id)).toEqual(["f1", "x", "f2"]);
  });
  it("REQ-11116: sin función de grupo, toda la lista es un grupo; no muta la entrada", () => {
    const xs = [t("f1", "freetour"), t("a", "tangol")];
    const copia = [...xs];
    expect(nonFreetourFirst(xs, prov).map((x) => x.id)).toEqual(["a", "f1"]);
    expect(xs).toEqual(copia);
  });
  it("REQ-11116: la bandera ORDEN_NO_FREETOUR_PRIMERO solo vale con \"true\"", () => {
    expect(isOrdenNoFreetourPrimero({ ORDEN_NO_FREETOUR_PRIMERO: "true" })).toBe(true);
    for (const v of [undefined, "", "false", "TRUE ", "1", "preview"]) expect(isOrdenNoFreetourPrimero({ ORDEN_NO_FREETOUR_PRIMERO: v })).toBe(false);
  });
});

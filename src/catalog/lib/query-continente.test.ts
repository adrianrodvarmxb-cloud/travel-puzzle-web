import { describe, expect, it } from "vitest";
import { splitDestination, type CatalogEntry } from "./query";

const e = (id: string, countryNames: string[], cityNames: string[] = []) => ({ id, countryNames, cityNames, text: [...countryNames, ...cityNames].join(" ") }) as unknown as CatalogEntry;
const all = [e("it", ["italia", "italy"], ["roma"]), e("es", ["espana", "spain"]), e("pe", ["peru"])];
const ids = (q: string) => { const s = splitDestination(all, q); return s && { ids: all.filter(s.match).map((x) => x.id), kind: s.kind, rest: s.rest }; };

describe("buscar un continente", () => {
  it("REQ-431: «Europa» (en cualquier idioma) devuelve todo lo de ese continente", () => {
    for (const q of ["Europa", "europe"]) expect(ids(q)).toEqual({ ids: ["it", "es"], kind: "continent", rest: "" });
  });
  it("REQ-431: el resto del texto se busca dentro", () => {
    expect(ids("europa museos")).toEqual({ ids: ["it", "es"], kind: "continent", rest: "museos" });
  });
  it("REQ-431: ciudad y país siguen ganando al continente", () => {
    expect(ids("roma europa")?.kind).toBe("city");
  });
});

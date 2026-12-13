import { describe, it, expect } from "vitest";
import { otherExperiencesBlockView, type OtherCard } from "./cross-sell-view";

const card = (id: string, provider: string | null): OtherCard => ({ id, title: id, href: `/x/${id}`, provider });
const ficha = { id: "self", lang: "es" as const, city: { name: "Lima" } } as Parameters<typeof otherExperiencesBlockView>[0];

describe("REQ-11218: «Otras experiencias en la ciudad» con lo con costo de otros proveedores primero", () => {
  it("REQ-11218: una de pago de Tangol con menos reseñas va antes que las de pago de FREETOUR, y el free tour al final", () => {
    const paid = [card("ftp1", "freetour"), card("ftp2", "freetour"), card("tg", "tangol")];
    const free = [card("ftf", "freetour")];
    const v = otherExperiencesBlockView(ficha, paid, free, { includePaid: true });
    expect(v!.items.map((c) => c.id)).toEqual(["tg", "ftp1", "ftf"]);
  });
});

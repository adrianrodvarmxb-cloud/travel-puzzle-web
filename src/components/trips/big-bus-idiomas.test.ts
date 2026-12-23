import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { unitLabel } from "@/octo/lib/public-view";

const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("caja de compra de Big Bus en los 6 idiomas", () => {
  it("REQ-11948: los tipos de boleto salen en el idioma de la visita", () => {
    const u = { id: "a", type: "CHILD", name: "Child", minAge: null, maxAge: null } as never;
    expect(["es", "en", "pt", "fr", "de", "it"].map((l) => unitLabel(u, l))).toEqual(["Niño", "Child", "Criança", "Enfant", "Kind", "Bambino"]);
  });
  it("REQ-11948: la caja trae texto para pt, fr, de, it y la ficha le pasa el idioma real", () => {
    const box = src("./BigBusBuyBox.tsx");
    for (const l of ["pt", "fr", "de", "it"]) expect(box).toContain(`\n    ${l}: {`);
    for (const f of ["./TripFichaUnica.tsx", "./TripDetailView.tsx"]) expect(src(f)).not.toContain("lang === 'en' ? 'en' : 'es'} today");
  });
});

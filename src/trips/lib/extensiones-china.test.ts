// REQ-12425: extensiones de China como complemento de los circuitos. npx vitest run src/trips/lib/extensiones-china.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AdicionalesOpcionales } from "@/components/trips/AdicionalesOpcionales";

type Extra = { id: string; price: number };
type Imp = { trips: { ref: string; status?: string; trip: { cities: string[]; extras?: Extra[]; options: { adult: number }[] } }[] };
const { trips } = JSON.parse(readFileSync("imports/fantasticachina-2027.json", "utf8")) as Imp;
const exts = (t: Imp["trips"][number]) => (t.trip.extras ?? []).filter((e) => e.id.startsWith("ext-"));
const regulares = trips.filter((t) => t.ref.startsWith("FCH-R") && t.status !== "draft");
const de = (ref: string) => exts(trips.find((t) => t.ref === ref)!).map((e) => e.id.slice(4));

describe("REQ-12425: extensiones como complemento", () => {
  it("REQ-12425: solo en los 35 circuitos regulares publicados, al final de los extras (las traducciones van por posición)", () => {
    expect(regulares).toHaveLength(35);
    for (const t of trips) {
      if (!regulares.includes(t)) expect(exts(t), t.ref).toEqual([]);
      const all = t.trip.extras ?? [];
      expect(all.slice(all.length - exts(t).length), t.ref).toEqual(exts(t));
    }
  });
  it("REQ-12425: no se ofrece una ciudad que el circuito ya visita, y Shenzhen solo si termina en Shanghai", () => {
    expect(de("FCH-R14")).not.toContain("lhasa");
    expect(de("FCH-R11")).not.toContain("yunnan");
    expect(de("FCH-R25")).not.toContain("zhangjiajie");
    expect(de("FCH-R4")).not.toContain("shenzhen");
    expect(de("FCH-R2")).toEqual(["lhasa", "hongkong", "shenzhen", "yunnan", "huangshan", "zhangjiajie"]);
  });
  it("REQ-12425: el precio es el ya público de la ficha en borrador; el No. 1 usa la oferta de Hong Kong del tarifario", () => {
    const borrador: Record<string, string> = { lhasa: "R17", hongkong: "R18", shenzhen: "R19", yunnan: "R20", huangshan: "R21", zhangjiajie: "R22" };
    for (const t of regulares) for (const e of exts(t)) {
      const esperado = t.ref === "FCH-R1" && e.id === "ext-hongkong" ? 852 : trips.find((d) => d.ref === `FCH-${borrador[e.id.slice(4)]}`)!.trip.options[0].adult;
      expect(e.price, `${t.ref} ${e.id}`).toBe(esperado);
    }
  });
  it("REQ-12425: en el panel las extensiones van plegadas bajo «Extensiones (n)», aparte de los demás", () => {
    const choice = (id: string) => ({ id, name: id, price: 10, perPerson: true, from: false, condition: null });
    const out = renderToStaticMarkup(createElement(AdicionalesOpcionales, { choices: [choice("individual"), choice("ext-lhasa")], picked: [], onToggle: () => {}, money: String, lang: "es" }));
    expect(out).toMatch(/individual.*<details data-extensiones="true"><summary[^>]*>Extensiones \((<!-- -->)?1(<!-- -->)?\)<\/summary>.*ext-lhasa/);
  });
});

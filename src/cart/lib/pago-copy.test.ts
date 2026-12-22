import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CART_LANGS } from "./copy";
import { mxnTexto, pagoCopy } from "./pago-copy";

const dictamen = readFileSync("docs/legal/dictamen-tarjeta-mismo-viaje-2026-12-21.md", "utf8");

describe("textos de «Autorizar y pagar mi viaje»", () => {
  it("REQ-11701: el español es el texto literal del dictamen", () => {
    const c = pagoCopy("es");
    for (const t of [`**${c.titulo}**`, c.autoriza, `**[${c.boton}]**`, c.stripe("[folio]", "$T MXN"), "Total máximo: $T MXN"]) expect(dictamen).toContain(t);
  });
  it("REQ-11701: los 6 idiomas traen todos los textos, ninguno repetido del español, y los demás dicen que rige el español", () => {
    const plano = (o: object): string[] => Object.values(o).flatMap((v) => typeof v === "function" ? [v("X", "Y")] : v && typeof v === "object" ? plano(v) : [String(v)]);
    const es = plano(pagoCopy("es"));
    for (const l of CART_LANGS) {
      const t = plano(pagoCopy(l));
      expect(t).toHaveLength(es.length);
      expect(t.every((x) => x.trim().length > 0)).toBe(true);
      if (l === "es") continue;
      expect(pagoCopy(l).rige).toBeTruthy();
      expect(t.filter((x) => x.length > 25 && es.includes(x))).toEqual([]);
    }
  });
  it("REQ-11701: montos en pesos con centavos", () => expect(mxnTexto(1234567.5)).toBe("$1,234,567.50 MXN"));
});

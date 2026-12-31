import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/tangol/tour-43-glaciar-perito-moreno.json";
import { tangolToFicha, type TangolInput } from "../adapters/tangol";
import { localPrice, localPriceUrl } from "./local-price";
import { panelView, type PanelContext } from "./panel-view";
import { parseLocalPriceQuery } from "../schemas/local-price-query";
import type { PanelPlan } from "./panel-plan";

const rec = (code: string, rackAdult: number, transferIncluded: boolean | null) => ({ code, description: null, startTime: null, currency: "USD", rackAdult, transferIncluded });
const ficha = (conDos: boolean) => tangolToFicha({
  row: fixture as unknown as TangolInput["row"], translation: fixture.translation,
  city: { slug: fixture.city.slug, name: fixture.city.name }, country: fixture.country, lang: "es",
  taxonomy: { tipo: { slug: "x", label: "x" }, temas: [], atributos: [] }, map: null,
  optionRecords: conDos ? [rec("38", 119, true), rec("53673", 98, false)] : [rec("38", 98, true), rec("53673", 98, true)],
} as TangolInput);
const ctx: PanelContext = { visitorCountry: null, fx: null, whatsapp: null, prefill: {} as PanelContext["prefill"], milaEnabled: false, cartEnabled: false, localCurrency: true };
const plan = { control: "request", paymentNote: "none", chargeCurrency: null } as unknown as PanelPlan;

describe("Precio «Desde» cuando las opciones cuestan distinto", () => {
  it("REQ-11925: el precio dice «Desde», también el que pide el navegador", () => {
    const v = panelView(ficha(true), plan, ctx);
    expect(v.price?.text.startsWith("Desde ")).toBe(true);
    const q = parseLocalPriceQuery(new URL(v.price!.localUrl!, "https://x").searchParams)!;
    expect(localPrice(q.price, { visitorCountry: null, fx: null, lang: "es" }).text.startsWith("Desde ")).toBe(true);
    expect(panelView(ficha(false), plan, ctx).price?.text.startsWith("Desde")).toBe(false);
    expect(localPriceUrl({ amount: 1, currency: "USD", per: "person" }, "es")).not.toContain("from");
  });
  it("REQ-11925: «Incluye» no promete traslado a la opción que no lo trae", () => {
    const linea = ficha(true).includes.find((s) => /transporte/i.test(s));
    expect(linea).toBe("Servicio de transporte (no incluido en las opciones sin traslado)");
    expect(ficha(false).includes).toContain("Servicio de transporte.");
  });
  // Caso real de Big Ice (D1, 30-12-2026): la opción 142 llega sin marca de traslado y la 54718 «Sin Traslados».
  it("REQ-11925: con una opción sin marca y otra sin traslado, «Incluye» también lo aclara", () => {
    const real = tangolToFicha({
      row: fixture as unknown as TangolInput["row"], translation: fixture.translation,
      city: { slug: fixture.city.slug, name: fixture.city.name }, country: fixture.country, lang: "es",
      taxonomy: { tipo: { slug: "x", label: "x" }, temas: [], atributos: [] }, map: null,
      optionRecords: [rec("38", 652, null), rec("53673", 569, false)],
    } as TangolInput);
    expect(real.includes).toContain("Servicio de transporte (no incluido en las opciones sin traslado)");
  });
});

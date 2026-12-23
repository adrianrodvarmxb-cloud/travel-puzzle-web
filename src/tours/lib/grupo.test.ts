import { describe, expect, it } from "vitest";
import { grupoMinimo, textoGrupo } from "./grupo";
import { priceLabelsFor } from "./price-label";
import { cardPrice } from "./experience-card";
import { conGrupo, leerGrupos } from "../grupo-load";
import { availabilityRules } from "@/tangol/lib/rates";
import { panelView } from "@/ficha/lib/panel-view";
import { panelPlan } from "@/ficha/lib/panel-plan";
import { fichaEjemplo } from "@/ficha/lib/fixtures";

const t = (paxFrom: number, rackAdult: number) => ({ paxFrom, rackAdult });

describe("REQ-11904: el «Desde» dice desde cuántas personas aplica", () => {
  it("REQ-11904: cuenta las personas de la tarifa más baja", () => {
    expect(grupoMinimo([t(1, 100), t(2, 50)])).toBe(2);
    expect(grupoMinimo([t(1, 50), t(4, 50)])).toBe(1);
    expect(grupoMinimo([])).toBe(1);
    expect(textoGrupo(1, "es")).toBeNull();
    expect(textoGrupo(2, "es")).toBe("con 2 o más personas");
    expect(textoGrupo(3, "en")).toBe("for 3 or more people");
  });

  it("REQ-11904: la tarjeta lleva la nota bajo el precio, en su idioma", () => {
    const labels = priceLabelsFor([{ id: "a", price: 100, currency: "USD", grupoMin: 2 }, { id: "b", price: 100, currency: "USD" }], null, "es");
    expect(cardPrice({ free: false, label: labels.a }, "es")?.sub).toBe("con 2 o más personas");
    expect(cardPrice({ free: false, label: labels.b }, "es")?.sub ?? null).toBeNull();
    expect(cardPrice({ free: true, label: labels.a }, "es")?.sub ?? "").not.toContain("2 o más");
  });

  it("REQ-11904: el sync guarda grupoMin solo si exige grupo", () => {
    const resumen = (rates: { paxFrom: number; rackAdult: number }[]) => availabilityRules({ rates: rates.map((r) => ({ option: "1", validFrom: "2026-01-01", validTo: "2027-01-01", paxTo: 9, rackChild: null, currency: "USD", ...r })), blackouts: [], options: [] } as never);
    expect(resumen([t(1, 100), t(2, 50)]).grupoMin).toBe(2);
    expect(resumen([t(1, 100)])).not.toHaveProperty("grupoMin");
  });

  it("REQ-11904: lee los grupos de la base y marca las tarjetas", async () => {
    const db = { prepare: () => ({ all: async () => ({ results: [{ id: "a", n: 2 }] }) }) };
    expect(conGrupo([{ id: "a" }, { id: "b" }], await leerGrupos(db))).toEqual([{ id: "a", grupoMin: 2 }, { id: "b" }]);
  });

  it("REQ-11904: la ficha y su barra dicen la nota junto al precio", () => {
    const f = { ...fichaEjemplo(), lang: "es" as const, price: { amount: 100, currency: "USD", per: "person" as const, grupoMin: 2 } };
    const flags = { bookings: true, paidTours: true, directPurchase: true };
    const v = panelView(f, panelPlan(f, flags), { visitorCountry: null, fx: null, whatsapp: "5215512345678", prefill: {}, milaEnabled: true, cartEnabled: true });
    expect(v.price?.grupo).toBe("con 2 o más personas");
  });
});

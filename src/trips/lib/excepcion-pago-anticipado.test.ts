// REQ-12393: Fantástica China (acuerdo v6 firmado, cl. 4.1): con más de 45 días no hay cargo salvo pago anticipado.
import { describe, expect, it } from "vitest";
import { policyLines, politicaConRespaldo, type CancellationPolicy } from "./cancel-policy";
import { fichaCancellation } from "@/ficha/adapters/trip";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import { checkFicha } from "@/ficha/schemas/ficha";
import { CondicionesBlock } from "@/components/ficha/blocks/CondicionesBlock";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { conditionsView } from "@/ficha/lib/conditions-view";
import { politicaAceptada, politicaEnTexto } from "@/reservas-proveedor/lib/voucher";

const TRAMOS: CancellationPolicy = { type: "custom", tiers: [{ daysBefore: 46, refundPct: 100 }, { daysBefore: 30, refundPct: 90 }, { daysBefore: 0, refundPct: 0 }] };
const REGULAR = { tripId: "fch-c13-013", agencyId: "ag-fch" };
const LANGS = ["es", "en", "pt", "fr", "de", "it"] as const;
const how = { title: "t", steps: [] };

describe("REQ-12393: la excepción de pago anticipado acompaña a los tramos", () => {
  it("REQ-12393: la ficha conserva plazo y tramos y suma la excepción, en 6 idiomas distintos", () => {
    const textos = LANGS.map((l) => {
      const c = fichaCancellation(TRAMOS, l, REGULAR);
      expect(c?.hours).toBe(46 * 24);
      expect(c?.tiers?.length).toBeGreaterThan(1);
      return conditionsView(c, l, how).excepcion;
    });
    expect(textos[0]).toContain("con más de 45 días");
    expect(new Set(textos).size).toBe(6);
    expect(textos.every(Boolean)).toBe(true);
  });
  it("REQ-12393: pasa la validación de la ficha y se pinta entre el plazo y la tabla", () => {
    const r = checkFicha({ ...fichaEjemplo(), cancellation: fichaCancellation(TRAMOS, "es", REGULAR) });
    if (!r.ok) throw new Error(JSON.stringify(r));
    const html = renderToStaticMarkup(createElement(CondicionesBlock, { view: conditionsView(r.ficha.cancellation, "es", how), text: { heading: "Condiciones", cancellation: "Cancelación" } }));
    expect(html).toMatch(/hasta 46 días antes.*Excepción: si tu reserva.*<table/);
  });
  it("REQ-12393: carrito y comprobante la dicen al final de los tramos", () => {
    const lineas = policyLines(politicaConRespaldo(TRAMOS, REGULAR), { cancelStandard: "", cancelNone: "" }, "es");
    expect(lineas.at(-1)).toMatch(/^Excepción: /);
    for (const l of LANGS) expect(politicaEnTexto(politicaAceptada(JSON.stringify(TRAMOS), REGULAR), l).at(-1)).toBe(fichaCancellation(TRAMOS, l, REGULAR)?.excepcion);
  });
  it("REQ-12393: ni Gran Lujo (caso por caso) ni otro proveedor la llevan", () => {
    expect(politicaConRespaldo(TRAMOS, { tripId: "fch-fch-l01", agencyId: "ag-fch" }).excepcion).toBeUndefined();
    expect(fichaCancellation(TRAMOS, "es", { tripId: "exe-x", agencyId: "ag-exe" })).not.toHaveProperty("excepcion");
    expect(politicaEnTexto(TRAMOS, "es").join(" ")).not.toContain("Excepción");
  });
});

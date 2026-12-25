import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ViajeVista } from "@/cart/gestionar-viaje";
import { AutorizarViaje } from "./AutorizarViaje";
import { ViajeAutorizado } from "./ViajeAutorizado";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const pieza = { itemId: "a|2027-03-10", servicio: "Pekín 5 días", opera: "Fantástica China", fecha: "2027-03-10", montoMxn: 48500, politica: "Sin cargo hasta 30 días antes" };

describe("pantalla de pago del viaje (dictamen 21-12-2026)", () => {
  it("REQ-11701: condición 1, piezas, prestador, montos, política, total y autorización a la vista, antes del botón", () => {
    const html = renderToStaticMarkup(createElement(AutorizarViaje, { resumen: { piezas: [pieza], totalMxn: 48500, huella: "h", hayAparte: true, precios: {} }, lang: "es", email: "ana@example.com" }));
    const orden = ["Pekín 5 días", "$48,500.00 MXN", "opera Fantástica China · 10 mar 2027", "Sin cargo hasta 30 días antes", "Total máximo", "Al pulsar el botón autorizas a Travel Puzzle", "Los demás servicios de tu viaje", "Autorizar y pagar mi viaje"].map((t) => html.indexOf(t));
    expect(orden.every((i) => i >= 0)).toBe(true);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
    expect(html).toContain('value="ana@example.com"');
    expect(html).not.toContain("<details");
  });

  it("REQ-11619: junto al total dice que se cobra en pesos y que el banco puede sumar comisión o impuestos, en los 6 idiomas", () => {
    for (const [lang, frase] of [["es", "Se cobra en pesos mexicanos (MXN)"], ["en", "Charged in Mexican pesos (MXN)"], ["pt", "Cobrado em pesos mexicanos (MXN)"], ["fr", "Débité en pesos mexicains (MXN)"], ["it", "Addebitato in pesos messicani (MXN)"], ["de", "Abbuchung in mexikanischen Pesos (MXN)"]] as const) {
      const html = renderToStaticMarkup(createElement(AutorizarViaje, { resumen: { piezas: [pieza], totalMxn: 48500, huella: "h", hayAparte: false, precios: {} }, lang }));
      expect(html.indexOf(frase)).toBeGreaterThan(html.lastIndexOf("$48,500.00 MXN"));
      expect(html.indexOf(frase)).toBeLessThan(html.indexOf("<form"));
    }
  });

  it("REQ-11723: cada plazo de cancelación en su renglón y sin anunciar «Hoy pagas $0» (Adri, 22-12-2026)", () => {
    const p = { ...pieza, politica: "Hasta 46 días antes: 100% de reembolso. Hasta 30 días antes: 90% de reembolso" };
    const html = renderToStaticMarkup(createElement(AutorizarViaje, { resumen: { piezas: [p], totalMxn: 48500, huella: "h", hayAparte: false, precios: {} }, lang: "es" }));
    expect(html).not.toContain("Hoy pagas");
    expect(html).toContain("<li>Hasta 46 días antes: 100% de reembolso</li><li>Hasta 30 días antes: 90% de reembolso</li>");
  });

  const viaje = (o: Partial<ViajeVista> = {}): ViajeVista => ({ folio: "TPV-20261221-9F3A1C2B", estado: "autorizado", ultimos4: "4242", totalMxn: 48500, piezas: [{ ...pieza, estado: "pendiente", quitable: true }], ...o });
  const pinta = (v: ViajeVista) => renderToStaticMarkup(createElement(ViajeAutorizado, { viaje: v, t: "firma", lang: "es" }));

  it("REQ-11701: condición 7, un servicio sin confirmar y la tarjeta se pueden quitar; uno ya cobrado no", () => {
    const html = pinta(viaje());
    expect(html).toContain("Quitar servicio");
    expect(html).toContain("Quitar tarjeta");
    expect(html).toContain("Tarjeta terminada en 4242");
    expect(html).toContain("Esperando al prestador");
    const cobrado = pinta(viaje({ piezas: [{ ...pieza, estado: "cobrado", quitable: false }] }));
    expect(cobrado).toContain("Confirmado y pagado");
    expect(cobrado).not.toContain("Quitar servicio");
  });
  it("REQ-11732: si el prestador espera datos de los viajeros, su pieza lleva el enlace al formulario", () => {
    expect(pinta(viaje())).not.toContain("Mandar los datos");
    expect(pinta(viaje({ piezas: [{ ...pieza, estado: "cobrado", quitable: false, datosHref: "/mi-cuenta/reservas/x/datos?t=firma" }] }))).toMatch(/<a href="\/mi-cuenta\/reservas\/x\/datos\?t=firma"[^>]*>Mandar los datos que pide el prestador/);
  });
  it("REQ-11701: verificando, con la tarjeta quitada o cerrado no se ofrece quitar nada", () => {
    for (const estado of ["verificando", "tarjeta_quitada", "cerrado"] as const) {
      const html = pinta(viaje({ estado, piezas: [{ ...pieza, estado: "quitada", quitable: false }] }));
      expect(html).not.toContain("Quitar tarjeta");
      expect(html).not.toContain("Tarjeta terminada en");
    }
  });
});

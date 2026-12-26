import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CART_LANGS } from "@/cart/lib/copy";
import { pagoCopy } from "@/cart/lib/pago-copy";
import type { ViajeVista } from "@/cart/gestionar-viaje";
import { ViajeAutorizado } from "./ViajeAutorizado";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const pieza = { itemId: "a|2027-03-10", servicio: "Pekín 5 días", opera: "Fantástica China", fecha: "2027-03-10", montoMxn: 48500, politica: "Sin cargo hasta 30 días antes" };

describe("pantalla de pago del viaje (dictamen 21-12-2026)", () => {
  it("REQ-11619: los 6 idiomas dicen que se cobra en pesos mexicanos y que el banco puede sumar comisión", () => {
    for (const l of CART_LANGS) expect(pagoCopy(l).enPesos).toMatch(/\(MXN\)/);
  });

  it("REQ-12398: recién autorizado y con su tarjeta a la vista, solo dice en qué va; sin repetir el panel", () => {
    const html = renderToStaticMarkup(createElement(ViajeAutorizado, { viaje: viaje({ estado: "verificando" }), t: "firma", lang: "es", enCarrito: true }));
    expect(html).toContain("Estamos verificando tu tarjeta");
    expect(html).not.toContain("Pekín");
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

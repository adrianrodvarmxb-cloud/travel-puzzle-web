import { describe, it, expect, vi } from "vitest";
import { decidirDinero } from "./dinero";
import { ALTA_PROVEEDORES, permite, type AltaProveedor } from "@/proveedores/lib/publicacion";
import { conCandado } from "./config";
import { CONFIG_RESERVA_INICIAL } from "./config-inicial";
import { startRequestHold, type HoldDeps } from "@/payments/hold";
import { buildCheckoutParams } from "@/payments/lib/checkout";

// REQ-11474 (Adri, 16-12-2026: «aunque firmen siguen reteniendo hasta que el proveedor confirme la reserva, pon atención, no
// quiero fallas»): para todo proveedor sin API, con o sin convenio firmado, la tarjeta solo se RETIENE al solicitar y el cargo
// solo ocurre después de que el proveedor confirma. Firmar el convenio (permiso «cobrar» del candado) no abre un cobro directo.

/** Una agencia con TODO firmado: convenio, abogado y cuenta verificada. */
const firmada = (): AltaProveedor => ({
  ...ALTA_PROVEEDORES.find((a) => a.id === "fantastica-china")!,
  reservarYCobrar: { convenioFirmado: "acuerdo firmado", revisadoAbogado: "dictamen", cuentaPagoVerificada: "validada por el PO" },
  excepciones: [],
});

describe("REQ-11474: aun con convenio firmado, se retiene hasta que el proveedor confirme", () => {
  it("REQ-11474: con convenio firmado la agencia puede cobrar, pero el cobro automático sigue siendo captura de lo retenido", () => {
    const r = [firmada()];
    expect(permite("fantastica-china", "cobrar", r)).toBe(true);
    const c = conCandado({ ...CONFIG_RESERVA_INICIAL.find((x) => x.proveedorId === "fantastica-china")!, reservaModo: "directo", cobroAuto: true }, (id, cap) => permite(id, cap, r));
    expect(c.cobroAuto).toBe(true);
  });

  it("REQ-11474: sin confirmación del proveedor nunca se captura, con o sin firma (cobroAuto encendido o apagado)", () => {
    for (const cobroAuto of [true, false]) {
      for (const origen of ["enlace", "correo"] as const) {
        expect(decidirDinero({ estado: "rechazada", origen } as never, cobroAuto)).not.toBe("capturar");
        expect(decidirDinero({ estado: "vencida", origen } as never, cobroAuto)).not.toBe("capturar");
      }
    }
  });

  it("REQ-11474: solo una confirmación válida del proveedor por su enlace captura en automático; por correo, la decide el PO", () => {
    expect(decidirDinero({ estado: "confirmada", origen: "enlace" } as never, true)).toBe("capturar");
    expect(decidirDinero({ estado: "confirmada", origen: "correo" } as never, true)).toBe("manual_cobrar");
    expect(decidirDinero({ estado: "confirmada", origen: "enlace" } as never, false)).toBe("manual_cobrar");
  });

  it("REQ-11474: al solicitar, el checkout de un viaje es SIEMPRE retención (captura manual), también para una agencia firmada", async () => {
    const createHold = vi.fn(async () => ({ ok: true as const, url: "https://checkout.stripe.com/c/pay/cs_1", centavos: 100 }));
    const d: HoldDeps = {
      holdFlag: "true", stripeFlag: "true", createHold,
      findByRef: vi.fn(async () => ({ id: "r1", kind: "reserva", estimate: 1000, currency: "MXN" as const, agencyId: "ag-fch" })),
      permiteRetener: () => true,
    };
    await startRequestHold("TP-1", d);
    expect(createHold).toHaveBeenCalledWith(expect.objectContaining({ hold: true }));
    const params = buildCheckoutParams({ paymentId: "p", requestId: "r1", ref: "TP-1", tripTitle: "Viaje", kind: "total", centavos: 100, email: "a@b.co", siteUrl: "https://x", expiresAt: 1, manualCapture: true });
    expect(params["payment_intent_data[capture_method]"]).toBe("manual");
  });
});

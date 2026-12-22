import { describe, expect, it } from "vitest";
import { paramsSesionAutorizacion } from "./sesion-autorizacion";

const o = { customer: "cus_ABC123", folio: "TP-20261221-AB12", totalMxn: 2500.5, successUrl: "https://travelpuzzle.com.mx/ok", cancelUrl: "https://travelpuzzle.com.mx/no", version: "2026-12-21" };

describe("sesión de autorización del viaje (dictamen 21-12-2026)", () => {
  it("REQ-11701: condición 6, solo verifica la tarjeta (mode=setup, MXN, cliente) sin cobrar ni ofrecer guardarla para después", () => {
    const p = paramsSesionAutorizacion(o);
    expect(p).toMatchObject({ mode: "setup", currency: "mxn", customer: "cus_ABC123", success_url: o.successUrl, cancel_url: o.cancelUrl });
    expect(Object.keys(p).some((k) => k.includes("line_items") || k.includes("payment_method_save") || k.includes("setup_future_usage"))).toBe(false);
  });
  it("REQ-11701: oculta el aviso genérico de Stripe y pone el texto del dictamen con folio y total", () => {
    const p = paramsSesionAutorizacion(o);
    expect(p["consent_collection[payment_method_reuse_agreement][position]"]).toBe("hidden");
    expect(p["custom_text[submit][message]"]).toBe(
      "Autorizas a Travel Puzzle a cobrar cada servicio de tu viaje TP-20261221-AB12, hasta $2,500.50 MXN en total, cuando su prestador lo confirme. No la usaremos para nada más.",
    );
  });
  it("REQ-11701: condición 5, la sesión lleva folio, versión del texto y total para la evidencia", () => {
    const p = paramsSesionAutorizacion(o);
    expect([p["setup_intent_data[metadata][folio]"], p["setup_intent_data[metadata][texto_version]"], p["setup_intent_data[metadata][total_mxn]"], p["setup_intent_data[metadata][uso]"]])
      .toEqual(["TP-20261221-AB12", "2026-12-21", "2500.50", "mismo_viaje"]);
  });
  it("REQ-11701: rechaza un cliente de Stripe mal formado o un total no positivo", () => {
    expect(() => paramsSesionAutorizacion({ ...o, customer: "x" })).toThrow();
    expect(() => paramsSesionAutorizacion({ ...o, totalMxn: 0 })).toThrow();
  });
  it("REQ-11701: el texto de Stripe y su página van en el idioma del cliente", () => {
    const p = paramsSesionAutorizacion({ ...o, idioma: "pt" });
    expect(p.locale).toBe("pt-BR");
    expect(p["custom_text[submit][message]"]).toBe("Você autoriza a Travel Puzzle a cobrar cada serviço da sua viagem TP-20261221-AB12, até $2,500.50 MXN no total, quando o prestador confirmar. Não usaremos o cartão para mais nada.");
  });
});

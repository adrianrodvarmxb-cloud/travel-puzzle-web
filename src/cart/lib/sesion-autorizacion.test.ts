import { describe, expect, it } from "vitest";
import { paramsSesionAutorizacion } from "./sesion-autorizacion";

const o = { customer: "cus_ABC123", folio: "TP-20261221-AB12", totalMxn: 2500.5, successUrl: "https://travelpuzzle.com.mx/ok", cancelUrl: "https://travelpuzzle.com.mx/no", version: "2026-12-21" };

describe("sesión de autorización del viaje (dictamen 21-12-2026)", () => {
  it("REQ-12537: retiene el monto al momento (mode=payment, captura manual, MXN) sin cobrar ni guardar la tarjeta", () => {
    const p = paramsSesionAutorizacion(o);
    expect(p).toMatchObject({ mode: "payment", customer: "cus_ABC123", success_url: o.successUrl, cancel_url: o.cancelUrl, "payment_intent_data[capture_method]": "manual", "line_items[0][price_data][currency]": "mxn", "line_items[0][price_data][unit_amount]": "250050" });
    expect(Object.keys(p).some((k) => k.includes("payment_method_save") || k.includes("setup_future_usage") || k.includes("setup_intent"))).toBe(false);
    expect([p["metadata[hold]"], p["metadata[payment_id]"]]).toEqual([undefined, undefined]); // nunca se confunde con la retención de una ficha
  });
  it("REQ-12537: pone el texto del dictamen con folio y total", () => {
    const p = paramsSesionAutorizacion(o);
    expect(p["custom_text[submit][message]"]).toBe(
      "Autorizas a Travel Puzzle a cobrar cada servicio de tu viaje TP-20261221-AB12, hasta $2,500.50 MXN en total, cuando su prestador lo confirme. No la usaremos para nada más. Tu banco aparta ese monto ahora; si no se confirma en 6 días, se libera sin cargo.",
    );
  });
  it("REQ-11701: condición 5, la sesión lleva folio, versión del texto y total para la evidencia", () => {
    const p = paramsSesionAutorizacion(o);
    expect([p["payment_intent_data[metadata][folio]"], p["payment_intent_data[metadata][texto_version]"], p["payment_intent_data[metadata][total_mxn]"], p["payment_intent_data[metadata][uso]"]])
      .toEqual(["TP-20261221-AB12", "2026-12-21", "2500.50", "mismo_viaje"]);
  });
  it("REQ-11701: rechaza un cliente de Stripe mal formado o un total no positivo", () => {
    expect(() => paramsSesionAutorizacion({ ...o, customer: "x" })).toThrow();
    expect(() => paramsSesionAutorizacion({ ...o, totalMxn: 0 })).toThrow();
  });
  it("REQ-11701: el texto de Stripe y su página van en el idioma del cliente", () => {
    const p = paramsSesionAutorizacion({ ...o, idioma: "pt" });
    expect(p.locale).toBe("pt-BR");
    expect(p["custom_text[submit][message]"]).toBe("Você autoriza a Travel Puzzle a cobrar cada serviço da sua viagem TP-20261221-AB12, até $2,500.50 MXN no total, quando o prestador confirmar. Não usaremos o cartão para mais nada. Seu banco reserva esse valor agora; se não for confirmado em 6 dias, ele é liberado sem cobrança.");
  });
});

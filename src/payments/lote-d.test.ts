import { describe, expect, it } from "vitest";
import { buildHeldPOAviso } from "./lib/held-po";
import { buildCheckoutParams, cancelUrlRetencion } from "./lib/checkout";
import { buildHeldCustomerEmail } from "./lib/email";
import { handleStripeWebhook, type WebhookDeps } from "./service";

const base = { ref: "SOL-20261212-ABCD", tripTitle: "Jordania 8 días", centavos: 4_500_000, heldAt: new Date("2026-12-12T12:00:00Z"), adminUrl: "https://travelpuzzle.com.mx/admin/solicitudes",
  proveedor: { nombre: "Exotic Escapes", email: "angela.ballen@exoticescapes.co.in" } };

describe("REQ-11378: aviso al PO de la retención después de la solicitud automática", () => {
  it("REQ-11378: si ya salió sola dice «Ya se le pidió (TP-…)» con el buzón de la config, no Agency.email", () => {
    const a = buildHeldPOAviso({ ...base, reserva: { solicitud: { estado: "enviada", folio: "TP-SOL-20261212-ABCD" }, proveedor: "Jordan Experience", buzon: "sales2@jordanexperience.com" } });
    expect(a.asunto).toBe("Tarjeta retenida SOL-20261212-ABCD: ya se le pidió (TP-SOL-20261212-ABCD)");
    expect(a.texto).toContain("Ya se le pidió (TP-SOL-20261212-ABCD); no la pidas a mano.");
    expect(a.texto).toContain("Proveedor: Jordan Experience (buzón de reservas: sales2@jordanexperience.com)");
    expect(a.texto).not.toContain("angela.ballen");
  });
  it("REQ-11378: sin buzón confirmado (Exotic) lo dice y pide a mano; esperando el «sí B-…» no la pide a mano", () => {
    const x = buildHeldPOAviso({ ...base, reserva: { solicitud: null, proveedor: "Exotic Escapes", buzon: null } });
    expect(x.texto).toContain("Proveedor: Exotic Escapes (sin buzón de reservas confirmado)");
    expect(x.texto).toContain("Pídesela al proveedor.");
    const b = buildHeldPOAviso({ ...base, reserva: { solicitud: { estado: "pendiente_aprobacion", folio: "TP-SOL-20261212-ABCD" }, proveedor: "Inca World Peru", buzon: "centralincaworldtravel@gmail.com" } });
    expect(b.asunto).toContain("espera tu «sí»");
    expect(b.texto).toContain("no la pidas a mano");
  });

  it("REQ-11378, REQ-11383: el webhook corre afterHeld antes del aviso al PO y del correo con el plazo (un solo correo al viajero)", async () => {
    const orden: string[] = []; const correos: { subject: string; text: string }[] = [];
    const d: WebhookDeps = {
      enabled: true, secret: "s", now: new Date("2026-12-12T12:00:00Z"), siteUrl: "https://travelpuzzle.com.mx", logoUrl: "l",
      verify: async () => true, markPaid: async () => null, markExpired: async () => undefined,
      markHeld: async () => ({ id: "p1", requestId: "r1", kind: "total", amountCentavos: 4_500_000 }),
      findRequest: async () => ({ id: "r1", ref: "SOL-20261212-ABCD", tripTitle: "Jordania", email: "ana@example.com", firstName: "Ana", language: "es" }),
      setRequestStatus: async () => undefined,
      sendCustomer: async (m) => { orden.push("cliente"); correos.push(m); }, sendTeam: async () => { orden.push("equipo"); },
      afterHeld: async () => { orden.push("afterHeld"); return ["enviada"]; },
      avisoPOHeld: async () => { orden.push("avisoPO"); },
      plazoRetencion: async () => { orden.push("plazo"); return "domingo, 13 de diciembre, 06:00 (hora del centro de México)"; },
    };
    const ev = { type: "checkout.session.completed", data: { object: { id: "cs_1", payment_intent: "pi_1", amount_total: 4_500_000, payment_status: "unpaid", metadata: { payment_id: "p1", hold: "1" } } } };
    expect(await handleStripeWebhook(JSON.stringify(ev), "sig", d)).toBe("held");
    expect(orden.indexOf("afterHeld")).toBeLessThan(orden.indexOf("avisoPO"));
    expect(orden.indexOf("afterHeld")).toBeLessThan(orden.indexOf("cliente"));
    expect(correos).toHaveLength(1);
    expect(correos[0].text).toContain("te confirmamos antes del domingo, 13 de diciembre, 06:00");
  });
});

describe("REQ-11383: el correo de la retención lleva el plazo", () => {
  it("REQ-11383: con plazo dice antes de cuándo; sin él, el texto de siempre", () => {
    const i = { ref: "SOL-1", tripTitle: "X", firstName: "Ana", kind: "total" as const, centavos: 100_00, logoUrl: "l" };
    expect(buildHeldCustomerEmail({ ...i, confirmarAntesDe: "lunes, 14 de diciembre, 10:00 (hora del centro de México)" }).text).toContain("te confirmamos antes del lunes, 14 de diciembre, 10:00");
    expect(buildHeldCustomerEmail(i).text).toContain("La retención dura hasta 7 días");
  });
  it("REQ-11868: sin plazo, no promete un aviso previo que nadie manda, en ningún idioma", () => {
    const i = { ref: "SOL-1", tripTitle: "X", firstName: "Ana", kind: "total" as const, centavos: 100_00, logoUrl: "l" };
    for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const)
      expect(buildHeldCustomerEmail({ ...i, idioma: lang }).text, lang).not.toMatch(/te escribiremos antes|write to you before|escreveremos antes|écrirons avant|schreiben Ihnen vorher|scriveremo prima/);
  });
});

describe("REQ-11382: si el cliente cancela en Stripe vuelve a la ficha con «falta tu tarjeta»", () => {
  it("REQ-11382: cancel_url a la ficha con ?tarjeta=falta; sin ficha válida, a /viajes/gracias del folio; nunca a «/»", () => {
    expect(cancelUrlRetencion("https://travelpuzzle.com.mx/", "SOL-1", "/viajes/jordania/petra-8-dias")).toBe("https://travelpuzzle.com.mx/viajes/jordania/petra-8-dias?tarjeta=falta&folio=SOL-1#solicitar");
    expect(cancelUrlRetencion("https://travelpuzzle.com.mx", "SOL-1", "/en/viajes/jordan/petra")).toContain("/en/viajes/jordan/petra?tarjeta=falta");
    expect(cancelUrlRetencion("https://travelpuzzle.com.mx", "SOL-1", "https://malo.com/x")).toBe("https://travelpuzzle.com.mx/viajes/gracias?folio=SOL-1&tarjeta=falta");
    const p = buildCheckoutParams({ paymentId: "p", requestId: "r", ref: "SOL-1", tripTitle: "T", kind: "total", centavos: 1000, email: "a@b.c", siteUrl: "https://travelpuzzle.com.mx", expiresAt: 1, manualCapture: true, cancelPath: "/viajes/x/y" });
    expect(p.cancel_url).toBe("https://travelpuzzle.com.mx/viajes/x/y?tarjeta=falta&folio=SOL-1#solicitar");
    expect(buildCheckoutParams({ paymentId: "p", requestId: "r", ref: "SOL-1", tripTitle: "T", kind: "total", centavos: 1000, email: "a@b.c", siteUrl: "https://travelpuzzle.com.mx", expiresAt: 1 }).cancel_url).toBe("https://travelpuzzle.com.mx/");
  });
});

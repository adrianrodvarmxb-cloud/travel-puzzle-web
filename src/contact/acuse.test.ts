import { describe, expect, it, vi } from "vitest";
import { submitContact, type ContactDeps } from "./send";
import { contactMessageSchema, advisorMessageSchema } from "./schemas/message";
import { buildAcuseEmail, prefillAcuse } from "./lib/acuse";

const msg = contactMessageSchema.parse({
  kind: "contacto", name: "Ana <b>López</b> http://spam.example", email: "ana@example.com", phone: "", topic: "viaje",
  message: "Compra ya en https://malo.example <script>x</script>", consent: true, website: "", elapsedMs: 9000, language: "es",
});
const asesor = advisorMessageSchema.parse({
  kind: "asesor", name: "Leo", email: "leo@example.com", phone: "", destination: "Visita https://malo.example",
  when: "", message: "", consent: true, website: "", elapsedMs: 9000, language: "en",
});
const acuse = { whatsapp: "525536490320", logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png" };

function deps(over: Partial<ContactDeps> = {}): ContactDeps {
  return { enabled: true, teamInbox: "info@travelpuzzle.com.mx", send: vi.fn().mockResolvedValue("id-1"), log: vi.fn(), acuse, ...over };
}

describe("acuse al viajero (REQ-11246)", () => {
  it("REQ-11246: tras avisar al equipo manda el acuse al viajero, con respuesta al buzón del equipo", async () => {
    const d = deps();
    expect(await submitContact(msg, d)).toEqual({ ok: true });
    const calls = (d.send as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(calls.map((c) => c.to)).toEqual(["info@travelpuzzle.com.mx", "ana@example.com"]);
    expect(calls[1].replyTo).toBe("info@travelpuzzle.com.mx");
    expect(calls[1].subject).toBe("Travel Puzzle / Recibimos tu mensaje");
  });

  it("REQ-11246: el acuse es texto fijo: no repite nombre, mensaje, destino ni enlaces de la persona", () => {
    for (const m of [msg, asesor]) {
      const e = buildAcuseEmail(m, acuse);
      for (const s of [e.subject, e.html, e.text]) {
        expect(s).not.toMatch(/López|Ana|Leo|malo\.example|spam\.example|<script>|Compra ya|Visita/);
      }
    }
  });

  it("REQ-11246: lleva el botón para seguir por WhatsApp con Mila, con texto prellenado fijo según el tema", () => {
    const e = buildAcuseEmail(msg, acuse);
    expect(e.html).toContain("Seguir por WhatsApp con Mila");
    expect(e.html).toContain("https://wa.me/525536490320?text=");
    expect(e.text).toContain(`https://wa.me/525536490320?text=${encodeURIComponent("Hola Mila, les escribí en el sitio: quiero armar un viaje.")}`);
    expect(prefillAcuse({ ...msg, topic: "reserva" }, "es")).toBe("Hola Mila, les escribí en el sitio: tengo una reserva.");
    expect(prefillAcuse(asesor, "en")).toBe("Hi Mila, I wrote on the website and I'd like help planning a trip.");
  });

  it("REQ-11246: en inglés si la persona usó el sitio en inglés; sin número de WhatsApp no hay botón", () => {
    const e = buildAcuseEmail(asesor, { logoUrl: acuse.logoUrl });
    expect(e.subject).toBe("Travel Puzzle / We received your message");
    expect(e.html).not.toContain("wa.me");
  });

  it("REQ-11246: si el acuse falla, el envío sigue «ok» y se registra", async () => {
    const send = vi.fn().mockResolvedValueOnce("id-1").mockRejectedValueOnce(new Error("Resend 422"));
    const d = deps({ send });
    expect(await submitContact(msg, d)).toEqual({ ok: true });
    expect(d.log).toHaveBeenCalledWith(expect.stringContaining("acuse no enviado: Resend 422"));
  });

  it("REQ-11246: sin acuse configurado, spam o falla del aviso al equipo, no se escribe al viajero", async () => {
    const sinAcuse = deps({ acuse: undefined });
    await submitContact(msg, sinAcuse);
    expect(sinAcuse.send).toHaveBeenCalledTimes(1);
    const spam = deps();
    await submitContact({ ...msg, website: "x" }, spam);
    expect(spam.send).not.toHaveBeenCalled();
    const falla = deps({ send: vi.fn().mockRejectedValue(new Error("Resend 500")) });
    expect(await submitContact(msg, falla)).toEqual({ ok: false, error: "envio" });
    expect(falla.send).toHaveBeenCalledTimes(1);
  });
});

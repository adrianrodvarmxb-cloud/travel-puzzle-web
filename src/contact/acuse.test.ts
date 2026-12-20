import { describe, expect, it, vi } from "vitest";
import { submitContact, type ContactDeps } from "./send";
import { contactMessageSchema, advisorMessageSchema } from "./schemas/message";
import { buildAcuseEmail, prefillAcuse } from "./lib/acuse";
import { leerEtiquetaLead } from "./lib/seguimiento";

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
  it("REQ-11246: tras avisar al equipo manda el acuse al viajero", async () => {
    const d = deps();
    expect(await submitContact(msg, d)).toEqual({ ok: true });
    const calls = (d.send as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(calls.map((c) => c.to)).toEqual(["info@travelpuzzle.com.mx", "ana@example.com"]);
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

const COD = "0123456789abcdef0123456789abcdef";

describe("REQ-11689: el acuse lo manda Mila desde comercial@", () => {
  it("REQ-11689: sale de comercial@ con respuesta a comercial@ y copia a Adri y Claudia; el aviso al equipo no cambia", async () => {
    const d = deps();
    await submitContact(msg, d);
    const [equipo, viajero] = (d.send as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(equipo.from).toBeUndefined();
    expect(equipo.replyTo).toBe("ana@example.com");
    expect(viajero.from).toBe("Mila · Travel Puzzle <comercial@travelpuzzle.com.mx>");
    expect(viajero.replyTo).toBe("comercial@travelpuzzle.com.mx");
    expect(viajero.cc).toEqual(["adrianrodvar@travelpuzzle.com.mx", "claulet@travelpuzzle.com.mx"]);
    expect(viajero.text.split("Mila Sinclair-Moorhead").length - 1).toBe(1); // el filtro de INC-039 no duplica la firma
    expect(viajero.html).toContain("Seguir por WhatsApp con Mila"); // conserva el botón
  });

  it("REQ-11689: lleva la firma de Mila con el aviso de IA y ya no promete «no te volveremos a escribir»", () => {
    for (const [m, firma] of [[msg, "Mila Sinclair-Moorhead"], [asesor, "Commercial, Travel Puzzle team"]] as const) {
      const e = buildAcuseEmail(m, acuse);
      expect(e.text).toContain(firma);
      expect(e.html).toContain(firma);
      expect(e.text).toMatch(/Mensaje asistido por IA|AI-assisted message/);
      expect(e.text).not.toMatch(/no te volveremos a escribir|won't write again/);
    }
    expect(buildAcuseEmail(msg, acuse).text).toContain("Soy Mila");
  });
});

describe("REQ-11690: código oculto y guardado del lead (solo con el seguimiento encendido)", () => {
  it("REQ-11690: con seguimiento, el botón lleva el código oculto y se guarda solo correo, idioma, tipo y tema", async () => {
    const guardar = vi.fn().mockResolvedValue(undefined);
    const now = new Date("2026-12-20T10:00:00Z");
    const d = deps({ seguimiento: { nuevoCodigo: () => COD, guardar, now: () => now } });
    await submitContact(msg, d);
    const viajero = (d.send as ReturnType<typeof vi.fn>).mock.calls[1][0];
    const wa = decodeURIComponent(/https:\/\/wa\.me\/525536490320\?text=(\S+)/.exec(viajero.text)![1]);
    expect(leerEtiquetaLead(wa)).toBe(COD);
    expect(wa.replace(/[\u2060\u200b\u200c]/g, "")).toBe("Hola Mila, les escribí en el sitio: quiero armar un viaje.");
    expect(guardar).toHaveBeenCalledWith({ id: COD, email: "ana@example.com", idioma: "es", tipo: "contacto", tema: "viaje", now });
    const ase = deps({ seguimiento: { nuevoCodigo: () => COD, guardar, now: () => now } });
    await submitContact(asesor, ase);
    expect(guardar).toHaveBeenLastCalledWith(expect.objectContaining({ email: "leo@example.com", idioma: "en", tipo: "asesor", tema: null }));
  });

  it("REQ-11690: sin seguimiento no hay código ni guardado (así está mientras la bandera siga apagada)", async () => {
    const d = deps();
    await submitContact(msg, d);
    const viajero = (d.send as ReturnType<typeof vi.fn>).mock.calls[1][0];
    expect(leerEtiquetaLead(decodeURIComponent(viajero.text))).toBeNull();
  });

  it("REQ-11690: si el acuse falla no se guarda; si falla el guardado, el envío sigue «ok» y se registra", async () => {
    const guardar = vi.fn().mockResolvedValue(undefined);
    const send = vi.fn().mockResolvedValueOnce("id-1").mockRejectedValueOnce(new Error("Resend 422"));
    await submitContact(msg, deps({ send, seguimiento: { nuevoCodigo: () => COD, guardar, now: () => new Date() } }));
    expect(guardar).not.toHaveBeenCalled();
    const roto = deps({ seguimiento: { nuevoCodigo: () => COD, guardar: vi.fn().mockRejectedValue(new Error("D1 caída")), now: () => new Date() } });
    expect(await submitContact(msg, roto)).toEqual({ ok: true });
    expect(roto.log).toHaveBeenCalledWith(expect.stringContaining("seguimiento no guardado: D1 caída"));
  });
});

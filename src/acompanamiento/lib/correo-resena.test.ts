import { describe, it, expect } from "vitest";
import { correoResenaViaje } from "./correo-resena";

describe("REQ-11359: correo post-tour de Tangol, Big Bus y bajo solicitud", () => {
  it("REQ-11359: 5 estrellas a WhatsApp con la calificación escrita y enlace para reportar un problema", () => {
    const m = correoResenaViaje({ lang: "es", ref: "SOL-1", firstName: "Ana", tourTitle: "City tour", logoUrl: "https://tp.test/l.png", whatsapp: "+52 55 1111 2222" });
    expect(m.subject).toBe("Travel Puzzle / ¿Qué tal estuvo? · City tour");
    expect((m.html.match(/wa\.me\/525511112222\?text=/g) ?? []).length).toBeGreaterThanOrEqual(6);
    expect(decodeURIComponent(m.text)).toContain("con 5 de 5 estrellas");
    expect(m.html).toContain("data-reportar-problema");
    expect(m.text).toContain("Reportar un problema: https://wa.me/525511112222");
    expect(m.text).toContain("responder a este correo");
    expect(`${m.text} ${m.html}`).not.toMatch(/FREETOUR|propina/i);
  });
  it("REQ-11359: sin WhatsApp configurado, sin estrellas y queda «responde a este correo»", () => {
    const m = correoResenaViaje({ lang: "en", ref: "SOL-1", firstName: "Ana", tourTitle: "City tour", logoUrl: "https://tp.test/l.png" });
    expect(m.html).not.toContain("wa.me");
    expect(m.text).toContain("reply to this email");
  });
});

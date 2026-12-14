import { describe, expect, it } from "vitest";
import { pieLegal, renderShell } from "./email-layout";

describe("REQ-11386: pie legal con enlaces en todos los correos al cliente", () => {
  it("REQ-11386: renderShell lleva contrato de adhesión, términos, privacidad y el RNT", () => {
    const h = renderShell({ lang: "es", subject: "s", preheader: "p", logoUrl: "l", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "x" }, body: "" });
    expect(h).toContain('href="https://travelpuzzle.com.mx/contrato-de-adhesion"');
    expect(h).toContain('href="https://travelpuzzle.com.mx/terminos"');
    expect(h).toContain('href="https://travelpuzzle.com.mx/privacidad"');
    expect(h).toContain("RNT 0410005dffc63");
    expect(h).toContain("data-pie-legal");
  });
  it("REQ-11386: en inglés y con otro origen", () => {
    const p = pieLegal("en", "https://preview.example.com/");
    expect(p).toContain('href="https://preview.example.com/terminos"');
    expect(p).toContain(">Consumer contract<");
  });
});

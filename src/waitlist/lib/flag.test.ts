import { describe, expect, it } from "vitest";
import { waitlistOn, waitlistWhatsappOn } from "./flag";
import { isAdultContactCheckEnabled } from "@/booking/lib/adult-contact";

const prod = "travelpuzzle.com.mx";
const prev = "abc-travel-puzzle-web.adrianrodvarmxb.workers.dev";

describe("REQ-11408: bandera de la lista de espera sin variable nueva", () => {
  it("REQ-11408: con el valor de hoy («true») está apagada en producción y en preview", () => {
    expect(waitlistOn("true", prod)).toBe(false);
    expect(waitlistOn("true", prev)).toBe(false);
    expect(waitlistOn(undefined, prev)).toBe(false);
  });
  it("REQ-11408: «lista-espera-preview» solo enciende en preview; «lista-espera» en todos lados", () => {
    expect(waitlistOn("true,lista-espera-preview", prev)).toBe(true);
    expect(waitlistOn("true,lista-espera-preview", prod)).toBe(false);
    expect(waitlistOn("true, Lista-Espera", prod)).toBe(true);
    expect(waitlistOn("false,lista-espera", prod)).toBe(true);
  });
  it("REQ-11408: la casilla de adulto sigue leyendo solo el primer valor", () => {
    expect(isAdultContactCheckEnabled("true")).toBe(true);
    expect(isAdultContactCheckEnabled("true,lista-espera-preview")).toBe(true);
    expect(isAdultContactCheckEnabled("false,lista-espera")).toBe(false);
    expect(isAdultContactCheckEnabled("truex")).toBe(false);
  });
  it("REQ-11408: el WhatsApp del aviso solo se ofrece con «lista-espera-whatsapp»", () => {
    expect(waitlistWhatsappOn("true,lista-espera")).toBe(false);
    expect(waitlistWhatsappOn("true,lista-espera,lista-espera-whatsapp")).toBe(true);
  });
});

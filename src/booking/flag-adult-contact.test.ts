import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { checkAdultContact, isAdultContactCheckEnabled } from "./lib/adult-contact";
import { waitlistOn, waitlistWhatsappOn } from "@/waitlist/lib/flag";

import { expandirWrangler } from "@/site/lib/banderas";
describe("REQ-3310: casilla «soy mayor de edad» encendida en producción (REQ-083)", () => {
  const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));

  it("REQ-3310: wrangler.jsonc enciende ADULT_CONTACT_CHECK_ENABLED con \"true\" exacto como primer valor (REQ-11408: tras la coma va la lista de espera)", () => {
    const valor = wrangler.match(/"ADULT_CONTACT_CHECK_ENABLED":\s*"([^"]*)"/)?.[1];
    expect(valor?.split(",")[0]).toBe("true");
    expect(isAdultContactCheckEnabled(valor)).toBe(true);
  });

  it("REQ-3310: encendida, la reserva sin la casilla se rechaza y con la casilla pasa", () => {
    const requerida = isAdultContactCheckEnabled(wrangler.match(/"ADULT_CONTACT_CHECK_ENABLED":\s*"([^"]*)"/)?.[1]);
    expect(checkAdultContact(undefined, requerida)).toEqual({ ok: false, code: "adult_required" });
    expect(checkAdultContact(true, requerida)).toEqual({ ok: true });
  });

  it("REQ-3310: el único cliente del endpoint de reserva manda la declaración cuando la bandera está encendida", () => {
    const form = readFileSync("src/components/events/Contexts/BookingFormContext.tsx", "utf8");
    expect(form).toMatch(/fetch\('\/api\/freetour\/booking'/);
    expect(form).toMatch(/adultContactCheck && \{ contactIsAdult \}/);
  });
});

describe("REQ-11420: aviso de lugar libre por WhatsApp encendido (PO, tarjeta 30-12-2026)", () => {
  it("REQ-11420: wrangler.jsonc trae lista-espera y lista-espera-whatsapp", () => {
    const valor = expandirWrangler(readFileSync("wrangler.jsonc", "utf8")).match(/"ADULT_CONTACT_CHECK_ENABLED":\s*"([^"]*)"/)?.[1];
    expect(waitlistOn(valor, "travelpuzzle.com.mx")).toBe(true);
    expect(waitlistWhatsappOn(valor)).toBe(true);
  });
});

import { describe, it, expect } from "vitest";
import { voucherExtime } from "./voucher-email";
import { normalizarEntrega } from "@/booking/lib/pases";

const pases = normalizarEntrega("TourCMS", [{ servicio: "Versalles", referenciaProveedor: "OP-7", simbologia: "QR_CODE", codigos: [{ valor: "AAA111", etiqueta: null, asiento: null }, { valor: "BBB222", etiqueta: null, asiento: null }], enlaces: [] }]);
const base = { ref: "SOL-1", title: "Versalles esencial", date: "2027-05-01", time: "08:00", pax: "2 adultos", firstName: "Ana", logoUrl: "https://x/logo.png", bookingId: "B9", voucherUrl: "https://v.tourcms.com/x", whatsapp: "5215512345678" };

describe("voucher de Extime por TourCMS", () => {
  it("REQ-11174 REQ-11187: lleva folio, número de Extime, un código por pasajero, el voucher del operador y la ayuda de Mila", () => {
    const m = voucherExtime(base, pases);
    expect(m.subject).toBe("Travel Puzzle / Tu reserva confirmada · SOL-1");
    for (const s of ["SOL-1", "B9", "AAA111", "BBB222", "OP-7", "https://v.tourcms.com/x", "wa.me/5215512345678"]) expect(m.html).toContain(s);
    for (const s of ["SOL-1", "B9", "AAA111", "BBB222", "https://v.tourcms.com/x"]) expect(m.text).toContain(s);
  });

  it("REQ-11174: en inglés si la compra fue en inglés; sin comisión ni neto", () => {
    const m = voucherExtime({ ...base, lang: "en" }, pases);
    expect(m.subject).toBe("Travel Puzzle / Your booking is confirmed · SOL-1");
    expect(m.html.toLowerCase()).not.toMatch(/comisi|commission|neto|\bnet\b/);
  });

  it("REQ-11174: un voucher que no es https no se enlaza", () => {
    expect(voucherExtime({ ...base, voucherUrl: "javascript:alert(1)" }, pases).html).not.toContain("javascript:");
  });
});

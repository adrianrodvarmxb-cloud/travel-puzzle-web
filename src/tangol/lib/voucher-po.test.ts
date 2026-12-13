import { describe, it, expect } from "vitest";
import { voucherCobroPO, type SolicitudVoucherPO } from "./voucher-po";
import { travellersMachineLine } from "@/booking/lib/tangol-travellers";

const solicitud = (o: Partial<SolicitudVoucherPO> = {}): SolicitudVoucherPO => ({
  ref: "SOL-20261212-106D", kind: "reserva", date: "2027-01-15", optionId: "68", optionName: "Regular",
  adults: 1, children: 0, infants: 0, email: "ana@example.com", phone: "", hotel: "Hotel Centro", comments: "", language: "es",
  notes: `Reserva de Tangol por API (tour 1234, opción 68).\n${travellersMachineLine([{ kind: "adult", firstName: "Ana", lastName: "Prueba", age: null }])}`,
  tripTitle: "Tour al Tigre", firstName: "Ana", time: "09:00", ...o,
});
const marca = { logoUrl: "https://tp.test/l.png", siteUrl: "https://tp.test" };
const confirmada = [{ provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528" }];

describe("REQ-11346: voucher de Tangol al cobrar un needs_po desde el panel", () => {
  it("REQ-11346: con OctoBooking de Tangol CONFIRMED arma el voucher con el número de Tangol y lo cobrado", () => {
    const v = voucherCobroPO({ solicitud: solicitud(), reservas: confirmada, centavos: 250000, marca });
    expect(v).not.toBeNull();
    expect(v!.subject).toContain("Tu reserva está confirmada");
    for (const s of ["OX2528", "Tour al Tigre", "MXN $2,500", "Ana Prueba", "SOL-20261212-106D"]) expect(v!.text, s).toContain(s);
    expect(v!.text).not.toContain("tu asesor te enviará");
  });
  it("REQ-11346: sin reserva de Tangol confirmada (o sin número) no hay voucher: sale el correo de siempre", () => {
    expect(voucherCobroPO({ solicitud: solicitud(), reservas: [], centavos: 1, marca })).toBeNull();
    expect(voucherCobroPO({ solicitud: solicitud(), reservas: [{ provider: "tangol", status: "PENDING_REVIEW", supplierReference: null }], centavos: 1, marca })).toBeNull();
    expect(voucherCobroPO({ solicitud: solicitud(), reservas: [{ provider: "tangol", status: "CONFIRMED", supplierReference: " " }], centavos: 1, marca })).toBeNull();
    expect(voucherCobroPO({ solicitud: solicitud(), reservas: [{ provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "B1" }], centavos: 1, marca })).toBeNull();
  });
  it("REQ-11346: CONFIRM_FAILED de Tangol también lleva voucher (Tangol confirmó; el PO cobró a mano)", () => {
    expect(voucherCobroPO({ solicitud: solicitud(), reservas: [{ provider: "tangol", status: "CONFIRM_FAILED", supplierReference: "OX9" }], centavos: 250000, marca })?.text).toContain("OX9");
  });
  it("REQ-11346: si la solicitud no es de Tangol por API, no hay voucher", () => {
    expect(voucherCobroPO({ solicitud: solicitud({ notes: "otra cosa" }), reservas: confirmada, centavos: 1, marca })).toBeNull();
  });
});

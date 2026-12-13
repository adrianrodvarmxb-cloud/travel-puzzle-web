import { describe, it, expect } from "vitest";
import { loadAccountVoucher, type AccountVoucherDeps } from "./voucher";

const req = { id: "req1", ref: "SOL-1", email: "Cliente@Mail.com", tripTitle: "Minitrekking", optionName: null, date: "2026-12-20", time: "07:30", hotel: "", language: "es", firstName: "Ana", adults: 1, children: 0, infants: 0 };
const deps = (o: Partial<AccountVoucherDeps> = {}): AccountVoucherDeps => ({
  findRequest: async () => req,
  findBooking: async () => ({ provider: "tangol", status: "CONFIRMED", supplierReference: "OX9", delivery: null }),
  paidCentavos: async () => 120000,
  marca: { logoUrl: "https://tp/logo.png", siteUrl: "https://tp" },
  ...o,
});

describe("REQ-11365: el voucher de Mi cuenta solo lo ve el titular", () => {
  it("REQ-11365: con el correo de la sesión (sin distinguir mayúsculas) entrega el voucher", async () => {
    const v = await loadAccountVoucher("SOL-1", "cliente@mail.com", deps());
    expect(v?.html).toContain("OX9");
  });
  it("REQ-11365: otro correo no ve la reserva", async () => {
    expect(await loadAccountVoucher("SOL-1", "otro@mail.com", deps())).toBeNull();
  });
  it("REQ-11365: sin reserva del proveedor no hay voucher", async () => {
    expect(await loadAccountVoucher("SOL-1", "cliente@mail.com", deps({ findBooking: async () => null }))).toBeNull();
  });
});

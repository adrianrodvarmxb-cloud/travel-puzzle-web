import { describe, it, expect } from "vitest";
import { voucherTangol, type VoucherTangolInput } from "./voucher";

const base: VoucherTangolInput = {
  lang: "es", ref: "SOL-20261212-A1B2", firstName: "Ana", tourTitle: "City tour por Buenos Aires", optionName: null,
  date: "2027-01-15", time: "09:00", adults: 2, children: 0, infants: 0, travellers: [{ firstName: "Ana", lastName: "Prueba" }],
  bookingConfirmation: "TG-1", pickUpLocation: null, pickUpTime: null,
  centavos: 185400, hoursCancelation: 48, logoUrl: "https://tp.test/logo.png", siteUrl: "https://travelpuzzle.com.mx",
};

describe("REQ-11458: el voucher dice lo cobrado en pesos y la moneda del proveedor", () => {
  it("REQ-11458: «MXN $1,854 (Equivale a $100 USD)» en español y en inglés; sin dato, solo pesos", () => {
    expect(voucherTangol({ ...base, original: { amount: 100, currency: "USD" } }).text).toMatch(/MXN \$1,854 \(Equivale a \$100 USD\)/);
    expect(voucherTangol({ ...base, lang: "en", original: { amount: 100, currency: "USD" } }).text).toMatch(/MXN \$1,854 \(Equivalent to \$100 USD\)/);
    expect(voucherTangol(base).text).not.toMatch(/Equivale/);
  });
});

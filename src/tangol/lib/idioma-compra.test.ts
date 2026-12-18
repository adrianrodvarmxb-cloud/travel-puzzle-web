import { describe, expect, it } from "vitest";
import { correoCancelacionTangol } from "./cancel-email";
import { contactosTexto, contactosVoucher } from "@/booking/lib/contactos-voucher";
import { accountVoucher } from "@/accounts/lib/voucher-view";

describe("REQ-11538: cancelación, contactos y Mi cuenta en el idioma de la compra", () => {
  const cancel = { ref: "SOL-1", bookingConfirmation: "OX9", tripTitle: "City tour", date: "2027-01-15", firstName: "Ana", logoUrl: "l", whatsapp: "5215512345678" };
  it("REQ-11538: el correo de cancelación sale en pt, fr, de e it; es y en igual; otro idioma, español", () => {
    expect(correoCancelacionTangol({ ...cancel, language: "pt" }).subject).toBe("Sua reserva SOL-1 foi cancelada");
    expect(correoCancelacionTangol({ ...cancel, language: "fr" }).text).toContain("en pesos mexicains");
    const de = correoCancelacionTangol({ ...cancel, language: "de" });
    expect(de.html).toContain('<html lang="de"');
    expect(de.text).toContain("Ihre Buchung „City tour“");
    expect(correoCancelacionTangol({ ...cancel, language: "it" }).html).toContain(encodeURIComponent("ho un dubbio sulla cancellazione"));
    expect(correoCancelacionTangol({ ...cancel, language: "en" }).subject).toBe("Your booking SOL-1 has been canceled");
    expect(correoCancelacionTangol({ ...cancel, language: "zh" }).subject).toBe("Tu reserva SOL-1 quedó cancelada");
  });
  it("REQ-11538: los bloques de contacto del voucher tienen título y etiquetas en los 6 idiomas", () => {
    const tel = { telefono: "+54 9 11 4991-4035", whatsapp: null };
    const t = (lang: "pt" | "fr" | "de" | "it") => contactosTexto(contactosVoucher({ lang, operador: "Tangol", telefonoOperador: tel, puntoEncuentro: "Obelisco" })).join("\n");
    expect(t("pt")).toContain("Ponto de encontro: Obelisco");
    expect(t("fr")).toContain("Téléphone de l'opérateur (Tangol)");
    expect(t("de")).toContain("Am Tag der Tour");
    expect(t("it")).toContain("Se l'operatore non risponde, scrivi a Mila.");
  });
  it("REQ-11538: Mi cuenta muestra el voucher de Tangol en el idioma de la compra", () => {
    const request = { ref: "SOL-1", tripTitle: "City tour", optionName: null, date: "2027-01-15", time: "09:00", hotel: "", language: "fr", firstName: "Ana", adults: 2, children: 0, infants: 0 };
    const booking = { provider: "tangol", status: "CONFIRMED", supplierReference: "OX9", delivery: null };
    const v = accountVoucher({ request, booking, centavos: 1000, marca: { logoUrl: "l", siteUrl: "s" } } as unknown as Parameters<typeof accountVoucher>[0]);
    expect(v?.subject).toBe("Travel Puzzle / Votre réservation est confirmée · SOL-1");
  });
});

import { describe, it, expect } from "vitest";
import { avisoIdiomaVoucher, recogidaDelVoucher, voucherDesdeReserva, voucherTangol, type VoucherTangolInput } from "./voucher";
import type { MakeBookingInput } from "./booking";
import type { DetalleTour } from "@/acompanamiento/lib/detalle";

const base: VoucherTangolInput = {
  lang: "es", ref: "SOL-20261212-106D", firstName: "Ana", tourTitle: "City tour por Buenos Aires", optionName: "Regular sin traslado",
  date: "2027-01-15", time: "09:00", adults: 2, children: 0, infants: 0, bookingConfirmation: "OX2528", pickUpLocation: null, pickUpTime: null,
  centavos: 180050, hoursCancelation: 48, logoUrl: "https://tp.test/logo.png", siteUrl: "https://travelpuzzle.com.mx", whatsapp: "+52 55 1234 5678",
  detalle: { puntoEncuentro: "Florida 165, Galería Güemes", mapsUrl: "https://www.google.com/maps/search/?api=1&query=Florida+165", duracion: "3 h 30 min", idiomas: "Español, Inglés", queLlevar: ["Calzado cómodo", "Agua"] },
  calendario: { google: "https://calendar.google.com/calendar/render?x=1", outlook: "https://outlook.live.com/calendar/0/deeplink/compose?x=1" },
};
const detalle: DetalleTour = { puntoEncuentro: "Florida 165", mapsUrl: "https://www.google.com/maps/search/?api=1&query=Florida+165", duracionMin: 210, duracion: "3 h 30 min", idiomas: "Español", queLlevar: ["Agua"], horasCancelacion: 48, ciudad: "Buenos Aires", pais: "AR", proveedor: "tangol", recogida: false };
const input = { tour: { tourId: 1, optionCode: "68", optionName: "Regular", date: "2027-01-15", time: "09:00" }, travellers: [] } as unknown as MakeBookingInput;
const request = { ref: "SOL-1", tripTitle: "City tour", optionName: "Regular sin traslado", date: "2027-01-15", time: "09:00", hotel: "Hotel Madero", language: "pt", firstName: "Ana", adults: 1, children: 0, infants: 0 };

describe("REQ-11357: voucher de Tangol con punto de encuentro, duración, idioma, qué llevar y Maps", () => {
  it("REQ-11357: sin recogida, el voucher pinta el punto de encuentro de la ficha con enlace a Google Maps", () => {
    const v = voucherTangol(base);
    for (const s of ["Punto de encuentro: Florida 165, Galería Güemes", "Duración: 3 h 30 min", "Idioma del tour: Español, Inglés", "Qué llevar:", "- Calzado cómodo", "Ver en Google Maps: https://www.google.com/maps"]) expect(v.text, s).toContain(s);
    expect(v.html).toContain("Ver en Google Maps");
  });
  it("REQ-11357: con recogida de Tangol, manda la recogida y no el punto ni Maps", () => {
    const v = voucherTangol({ ...base, pickUpLocation: "Hotel Madero" });
    expect(v.text).toContain("Recogida: Hotel Madero");
    expect(v.text).not.toContain("Punto de encuentro");
    expect(v.text).not.toContain("Google Maps");
  });
  it("REQ-11357: el hotel del cliente ya no se pinta como recogida en una opción sin traslado", () => {
    expect(recogidaDelVoucher(null, "Hotel Madero", "Regular sin traslado", null)).toBeNull();
    expect(recogidaDelVoucher(null, "Hotel Madero", "Regular", false)).toBeNull();
    expect(recogidaDelVoucher(null, "Hotel Madero", "Con traslado", null)).toBe("Hotel Madero");
    expect(recogidaDelVoucher(null, "Hotel Madero", "Regular", null)).toBe("Hotel Madero");
    expect(recogidaDelVoucher("Lobby Hotel X", "Hotel Madero", "Sin traslado", false)).toBe("Lobby Hotel X");
    const d = voucherDesdeReserva({ request, input, made: null, bookingConfirmation: "OX1", centavos: 1, tarifa: null, marca: { logoUrl: "l", siteUrl: "s" }, detalle });
    expect(d.pickUpLocation).toBeNull();
    expect(d.detalle?.puntoEncuentro).toBe("Florida 165");
  });
});

describe("REQ-11358: «Agregar a mi calendario» en el voucher de Tangol", () => {
  it("REQ-11358: botones de Google y Outlook y aviso del .ics adjunto", () => {
    const v = voucherTangol(base);
    expect(v.html).toContain("Google Calendar +");
    expect(v.html).toContain("Outlook +");
    expect(v.text).toContain("Agregar a mi calendario: https://calendar.google.com/");
    expect(voucherTangol({ ...base, calendario: null }).html).not.toContain("Google Calendar +");
  });
});

describe("REQ-11364: voucher en idiomas sin traducción", () => {
  it("REQ-11364: pt/fr/de/it llevan la línea «disponible en español e inglés»; es/en no", () => {
    expect(avisoIdiomaVoucher("pt")).toContain("Este comprovante está disponível em espanhol e inglês.");
    expect(avisoIdiomaVoucher("fr")).toContain("Este comprobante está disponible en español e inglés.");
    expect(avisoIdiomaVoucher("es")).toBeNull();
    expect(avisoIdiomaVoucher("en")).toBeNull();
    // REQ-11538 reemplaza la parte del voucher: una compra en pt ya no sale en español con el aviso, sino en portugués.
    const d = voucherDesdeReserva({ request, input, made: null, bookingConfirmation: "OX1", centavos: 1, tarifa: null, marca: { logoUrl: "l", siteUrl: "s" } });
    expect(voucherTangol({ ...d, lang: "es", idiomaPedido: "pt" }).html).toContain("data-aviso-idioma");
    expect(voucherTangol({ ...d, lang: "es", idiomaPedido: null }).html).not.toContain("data-aviso-idioma");
  });
});

describe("REQ-11538: voucher de Tangol en el idioma de la compra", () => {
  const base = () => voucherDesdeReserva({ request, input, made: null, bookingConfirmation: "OX1", centavos: 1, tarifa: null, marca: { logoUrl: "l", siteUrl: "s" } });
  it("REQ-11538: compra en pt → voucher en portugués, sin el aviso «solo español e inglés»", () => {
    const d = base();
    expect(d.lang).toBe("pt");
    const v = voucherTangol(d);
    expect(v.subject).toBe("Travel Puzzle / Sua reserva está confirmada · SOL-1");
    expect(v.text).toContain("sexta-feira, 15 de janeiro de 2027");
    expect(v.text).toContain("1 adulto");
    expect(v.text).toContain("Para sua reserva (alterações, cancelamento, dúvidas)");
    expect(v.html).toContain('<html lang="pt"');
    expect(v.html).not.toContain("data-aviso-idioma");
    expect(v.text).not.toContain("Tu reserva");
  });
  it("REQ-11538: fr, de e it con su fecha, personas y contactos; zh sigue en español", () => {
    const fr = voucherTangol({ ...base(), lang: "fr", infants: 2 });
    expect(fr.text).toContain("vendredi 15 janvier 2027");
    expect(fr.text).toContain("2 bébés");
    expect(fr.text).toContain("Annulations et modifications");
    const de = voucherTangol({ ...base(), lang: "de" });
    expect(de.text).toContain("Freitag, 15. Januar 2027");
    expect(de.subject).toContain("Ihre Buchung ist bestätigt");
    const it_ = voucherTangol({ ...base(), lang: "it" });
    expect(it_.text).toContain("venerdì 15 gennaio 2027");
    expect(it_.text).toContain("Per la tua prenotazione");
    expect(voucherDesdeReserva({ request: { ...request, language: "zh" }, input, made: null, bookingConfirmation: "OX1", centavos: 1, tarifa: null, marca: { logoUrl: "l", siteUrl: "s" } }).lang).toBe("es");
  });
});

import { describe, expect, it } from "vitest";
import { correoRecordatorio } from "./correo-recordatorio";
import { correoResenaViaje } from "./correo-resena";
import { correoCambioCliente } from "./vigilancia";
import { duracionTexto } from "./detalle";
import { bloqueAlternativas } from "./alternativas";
import { correoRespaldo } from "@/reservas-proveedor/lib/aviso-cliente";
import { correoRecordatorioViaje } from "@/reservas-proveedor/lib/recordatorio-viaje";
import { armarVoucher } from "@/reservas-proveedor/lib/voucher";
import { buildRequestCustomerEmail } from "@/trips/lib/request-email";

const rec = { variante: "reminder48" as const, ref: "SOL-3", firstName: "Ana", tourTitle: "City tour", optionName: null, fecha: "2027-01-15", hora: "09:00", proveedor: "tangol",
  confirmacion: "OX1", puntoEncuentro: "Obelisco", mapsUrl: null, recogida: null, duracion: null, queLlevar: [], horasCancelacion: 24, logoUrl: "l" };

describe("REQ-11539: correos de acompañamiento en el idioma de la compra", () => {
  it("REQ-11539: recordatorio de 48 h y del día, en pt, fr, de e it con su fecha", () => {
    const pt = correoRecordatorio({ ...rec, lang: "pt" });
    expect(pt.subject).toBe("Travel Puzzle / Seu tour é daqui a 2 dias · City tour · SOL-3");
    expect(pt.text).toContain("sexta-feira, 15 de janeiro de 2027");
    expect(pt.text).toContain("em pesos mexicanos");
    expect(correoRecordatorio({ ...rec, lang: "fr", variante: "dayOf" }).subject).toContain("c'est aujourd'hui");
    expect(correoRecordatorio({ ...rec, lang: "de" }).text).toContain("Sie finden Ihren Guide nicht?");
    expect(correoRecordatorio({ ...rec, lang: "it" }).html).toContain('<html lang="it"');
  });
  it("REQ-11539: reseña y aviso de cambio del operador en el idioma de la compra", () => {
    expect(correoResenaViaje({ lang: "de", ref: "SOL-3", firstName: "Ana", tourTitle: "City tour", logoUrl: "l" }).subject).toBe("Travel Puzzle / Wie war es? · City tour");
    expect(correoResenaViaje({ lang: "it", ref: "SOL-3", firstName: "Ana", tourTitle: "City tour", logoUrl: "l", whatsapp: "5215512345678" }).html).toContain(encodeURIComponent("voglio raccontarti"));
    const c = correoCambioCliente({ ref: "SOL-3", fecha: "2027-01-15", tourTitle: "City tour", firstName: "Ana", lang: "fr", logoUrl: "l" } as Parameters<typeof correoCambioCliente>[0], { tipo: "cancelada" } as Parameters<typeof correoCambioCliente>[1]);
    expect(c.subject).toBe("Travel Puzzle / Modification de votre réservation · SOL-3");
    expect(c.text).toContain("vendredi 15 janvier 2027");
  });
  it("REQ-11539: duración, alternativas y comprobante bajo solicitud en cada idioma", () => {
    expect(duracionTexto(2880, "de")).toBe("2 Tage");
    expect(duracionTexto(1440, "pt")).toBe("1 dia");
    expect(bloqueAlternativas({ alternativas: [{ titulo: "X", url: "https://a.b/x" }], calendarioUrl: null }, "it").text[0]).toBe("Altre opzioni nella stessa città");
    const v = armarVoucher({ folio: "SOL-3", numeroOperador: "N1", operador: null, viaje: "Petra", fecha: "15/01/2027", titular: "Ana", adultos: 2, menores: 1, infantes: 0,
      incluye: [], noIncluye: [], politica: [], emergencia: null, siteUrl: "https://x" }, "pt");
    expect(v.text.join("\n")).toContain("2 adultos, 1 criança");
  });
  it("REQ-11539: aviso de la solicitud bajo pedido y recordatorio previo en pt/de; el aviso a Mila sigue en es/en", () => {
    const base = { estado: "recibida" as const, folio: "SOL-3", telefono: "5215512345678", nombre: "Ana", email: "a@b.c", viaje: "Petra" };
    expect(correoRespaldo({ ...base, idioma: "pt" }, "l")?.subject).toBe("Travel Puzzle / Pedimos sua vaga ao operador · SOL-3");
    expect(correoRespaldo({ ...base, idioma: "de", estado: "rechazada" }, "l")?.text).toContain("Kein Platz");
    const r = correoRecordatorioViaje({ idioma: "it", email: "a@b.c", nombre: "Ana", folio: "SOL-3", viaje: "Petra", fecha: "15/01/2027", dias: 7, datos: ["pasaporte"], emergencia: null }, "l");
    expect(r?.subject).toBe("Travel Puzzle / Il tuo viaggio è tra 7 giorni · Petra · SOL-3");
  });
  it("REQ-11539: «Recibimos tu solicitud» en pt/fr/de/it (antes, inglés); idioma desconocido, español", () => {
    const s = { ref: "SOL-3", tripTitle: "Petra", tripCode: "P1", tripUrl: "", kind: "reserva" as const, when: "x", option: null, pax: "2", estimate: null, name: "", email: "", phone: "", hotel: "", comments: "", logoUrl: "l", adminUrl: "" };
    expect(buildRequestCustomerEmail(s, "fr").subject).toBe("Travel Puzzle / Demande de devis");
    expect(buildRequestCustomerEmail(s, "de").html).toContain('<html lang="de"');
    expect(buildRequestCustomerEmail(s, "en").subject).toBe("Travel Puzzle / Quote request");
    expect(buildRequestCustomerEmail(s, "zh").subject).toBe("Travel Puzzle / Solicitud de cotización");
  });
});

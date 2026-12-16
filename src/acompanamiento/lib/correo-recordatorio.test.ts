import { describe, it, expect } from "vitest";
import { correoRecordatorio, type RecordatorioInput } from "./correo-recordatorio";

const i: RecordatorioInput = {
  lang: "es", variante: "reminder48", ref: "SOL-20261212-106D", firstName: "Ana", tourTitle: "City tour Buenos Aires", optionName: "Regular",
  fecha: "2026-12-20", hora: "10:00", proveedor: "tangol", confirmacion: "OX2528", puntoEncuentro: "Florida 165, Galería Güemes",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Florida+165", recogida: null, duracion: "3 h", queLlevar: ["Calzado cómodo"],
  horasCancelacion: 48, calendario: { google: "https://calendar.google.com/x", outlook: "https://outlook.live.com/x" }, logoUrl: "https://tp.test/l.png", whatsapp: "+52 55 1111 2222",
};

describe("REQ-11356: recordatorio por correo de reservas con API", () => {
  it("REQ-11356: lleva operador y su teléfono, fecha y hora local, punto con Maps, qué llevar, política y ayuda de Travel Puzzle", () => {
    const m = correoRecordatorio(i);
    expect(m.subject).toBe("Travel Puzzle / Tu tour es en 2 días · City tour Buenos Aires · SOL-20261212-106D");
    for (const s of ["domingo 20 de diciembre de 2026", "10:00", "Florida 165, Galería Güemes", "Ver en Google Maps: https://www.google.com/maps", "OX2528",
      "Tangol Tours", "+54 9 11 4991-4035", "Calzado cómodo", "hasta 48 horas antes", "¿No encuentras a tu guía?", "Llama al operador", "wa.me/525511112222"]) expect(m.text, s).toContain(s);
    expect(m.html).toContain("Google Calendar +");
    expect(`${m.text} ${m.html}`).not.toMatch(/neto|comisi|reseller/i);
  });
  it("REQ-11356: la mañana del tour cambia asunto; con recogida no pinta punto ni Maps; Big Bus sin hora dice «todo el día»", () => {
    const d = correoRecordatorio({ ...i, variante: "dayOf", recogida: "Hotel Madero" });
    expect(d.subject).toContain("Hoy es tu tour");
    expect(d.text).toContain("Recogida: Hotel Madero");
    expect(d.text).not.toContain("Google Maps");
    const bb = correoRecordatorio({ ...i, proveedor: "bigbus-octo", operador: "Big Bus Tours", hora: null, horasCancelacion: null, lang: "en" });
    expect(bb.text).toContain("Valid all day");
    expect(bb.text).toContain("Service operated locally by: Big Bus Tours"); // REQ-11133
    expect(bb.text).not.toContain("Call the operator");
    expect(bb.text).toContain("depends on the tour");
  });
});

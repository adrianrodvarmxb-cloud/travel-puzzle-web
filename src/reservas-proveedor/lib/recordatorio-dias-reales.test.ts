import { describe, expect, it } from "vitest";
import { correoRecordatorioViaje, recordatorioDebido } from "./recordatorio-viaje";

describe("REQ-11869: el recordatorio dice los días que faltan de verdad", () => {
  it("REQ-11869: confirmada a 9 días → el de 30, pero dice 9", () => {
    expect(recordatorioDebido("2027-03-10", new Date("2027-03-01T00:00:00.000Z"), [])).toEqual({ enviar: 30, dias: 9, marcar: [30] });
    expect(recordatorioDebido("2027-03-10", new Date("2027-03-09T10:00:00.000Z"), [])).toMatchObject({ enviar: 2, dias: 1 });
  });
  it("REQ-11869: en singular cuando falta un día, en los 6 idiomas", () => {
    const base = { email: "a@b.co", nombre: "Ana", folio: "S", viaje: "X", fecha: "2027-03-10", dias: 1, datos: [], emergencia: null };
    const asuntos = (["es", "en", "pt", "fr", "de", "it"] as const).map((idioma) => correoRecordatorioViaje({ ...base, idioma }, "l")!.subject);
    expect(asuntos.map((a) => a.match(/1 \p{L}+/u)![0])).toEqual(["1 día", "1 day", "1 dia", "1 jour", "1 Tag", "1 giorno"]);
  });
});

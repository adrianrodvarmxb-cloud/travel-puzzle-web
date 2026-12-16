/**
 * REQ-11191 · REQ-11377: los dos teléfonos de asistencia en destino de Fantástica China (correo de Zhou Fan del
 * 16-12-2026: oficina +86 10 5869 7082 y emergencias 24 h +86 131 6185 4154) salen en «El día del tour» del voucher,
 * la confirmación y el recordatorio. Decisión del PO, 16-12-2026: «Los dos».
 */
import { describe, expect, it } from "vitest";
import { contactosTexto, contactosVoucher, telefonoOperador } from "./contactos-voucher";
import { emergenciaDe } from "@/reservas-proveedor/lib/config-inicial";
import { armarVoucher, type DatosVoucher } from "@/reservas-proveedor/lib/voucher";
import { correoRecordatorioViaje } from "@/reservas-proveedor/lib/recordatorio-viaje";

const EMERG = "+86 131 6185 4154";
const OFICINA = "+86 10 5869 7082";

const solicitud = (lang: "es" | "en"): DatosVoucher => ({
  folio: "TP-9", numeroOperador: "FC-1", operador: "Fantástica China", viaje: "China esencial", fecha: "10 mar", hora: null, punto: "Aeropuerto de Pekín",
  titular: "Ana Pérez", adultos: 2, menores: 0, infantes: 0, incluye: [], noIncluye: [], politica: [], emergencia: emergenciaDe("fantastica-china"),
  siteUrl: "https://travelpuzzle.com.mx", whatsapp: null, idioma: lang,
} as unknown as DatosVoucher);

describe("REQ-11191: teléfonos de asistencia en destino de Fantástica China", () => {
  it("REQ-11377: el expediente da los dos teléfonos, con su fuente", () => {
    const e = emergenciaDe("fantastica-china");
    expect(e).toMatchObject({ telefono: EMERG, oficina: OFICINA });
    expect(e?.fuente).toContain("Zhou Fan");
    expect(telefonoOperador("fantastica-china")).toEqual({ telefono: EMERG, whatsapp: null, oficina: OFICINA });
  });

  it("REQ-11191: «El día del tour» trae emergencias 24 h y la oficina, en ese orden", () => {
    const b = contactosVoucher({ lang: "es", operador: "Fantástica China", telefonoOperador: telefonoOperador("fantastica-china"), puntoEncuentro: "Aeropuerto de Pekín" });
    const dia = b.find((x) => x.uso === "dia-del-tour")!;
    expect(dia.filas.map((f) => f.valor)).toEqual(["Aeropuerto de Pekín", EMERG, OFICINA, "Si el operador no responde, escríbele a Mila."]);
    expect(dia.filas[1]).toMatchObject({ etiqueta: "Emergencias 24 h del operador", href: "tel:+8613161854154" });
    expect(dia.filas[2]).toMatchObject({ etiqueta: "Oficina del operador (horario de oficina)", href: "tel:+861058697082" });
    const en = contactosTexto(contactosVoucher({ lang: "en", telefonoOperador: telefonoOperador("fantastica-china") }));
    expect(en).toContain(`- Operator 24 h emergencies: ${EMERG}`);
    expect(en).toContain(`- Operator office (office hours): ${OFICINA}`);
  });

  it("REQ-11191: sin teléfono de oficina, Jordan y Tangol se quedan como estaban", () => {
    const j = contactosVoucher({ lang: "es", operador: "Jordan Experience", telefonoOperador: telefonoOperador("jordan-experience") });
    expect(j[1].filas.map((f) => f.etiqueta)).toEqual(["Teléfono del operador (Jordan Experience)", ""]);
  });

  it.each(["es", "en"] as const)("REQ-11191: el voucher y el recordatorio de Fantástica China traen los dos teléfonos (%s)", (l) => {
    const v = armarVoucher(solicitud(l), l);
    for (const s of [v.text.join("\n"), v.html]) { expect(s).toContain(EMERG); expect(s).toContain(OFICINA); }
    const r = correoRecordatorioViaje({ idioma: l, email: "a@b.co", nombre: "Ana", folio: "TP-9", viaje: "China", fecha: "10 mar", punto: "Pekín", dias: 7, datos: [], emergencia: emergenciaDe("fantastica-china") }, "https://x/l.png")!;
    for (const s of [r.text, r.html]) { expect(s).toContain(EMERG); expect(s).toContain(OFICINA); }
  });
});

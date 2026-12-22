import { describe, expect, it } from "vitest";
import { buildRecordatorioEmail } from "./recordatorio";
import { leerEtiquetaLead } from "./seguimiento";

const COD = "0123456789abcdef0123456789abcdef";
const o = { whatsapp: "525536490320", logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png", codigo: COD };
const wa = (t: string) => decodeURIComponent(/https:\/\/wa\.me\/525536490320\?text=(\S+)/.exec(t)![1]);

describe("REQ-11691: texto del único recordatorio", () => {
  it("REQ-11691: texto fijo en español, firmado por Mila, que dice que es el único recordatorio", () => {
    const e = buildRecordatorioEmail({ idioma: "es", tipo: "contacto", tema: "reserva" }, o);
    expect(e.subject).toBe("Travel Puzzle / ¿Seguimos con tu viaje?");
    expect(e.text).toContain("Es el único recordatorio que te enviaremos.");
    expect(e.text).toContain("Mila Sinclair-Moorhead");
    expect(e.html).toContain("Seguir por WhatsApp con Mila");
  });

  it("REQ-11691: el botón repite el prellenado fijo del acuse según tipo y tema, con el código oculto", () => {
    const t = wa(buildRecordatorioEmail({ idioma: "es", tipo: "contacto", tema: "reserva" }, o).text);
    expect(t.replace(/[\u2060\u200b\u200c]/g, "")).toBe("Hola Mila, les escribí en el sitio: tengo una reserva.");
    expect(leerEtiquetaLead(t)).toBe(COD);
    const en = wa(buildRecordatorioEmail({ idioma: "en", tipo: "asesor", tema: null }, o).text);
    expect(en.replace(/[\u2060\u200b\u200c]/g, "")).toBe("Hi Mila, I wrote on the website and I'd like help planning a trip.");
  });

  it("REQ-11691: en inglés; sin número de WhatsApp no hay botón", () => {
    const e = buildRecordatorioEmail({ idioma: "en", tipo: "contacto", tema: "otro" }, { ...o, whatsapp: undefined });
    expect(e.subject).toBe("Travel Puzzle / Shall we continue with your trip?");
    expect(e.text).toContain("This is the only reminder we'll send.");
    expect(e.html).not.toContain("wa.me");
  });
});

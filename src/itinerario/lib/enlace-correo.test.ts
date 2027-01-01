import { describe, expect, it } from "vitest";
import { correoRecordatorio } from "@/acompanamiento/lib/correo-recordatorio";
import { buildBookingConfirmationEmail } from "@/notifications/lib/booking-email";
import { correoRespaldo } from "@/reservas-proveedor/lib/aviso-cliente";
import { ETIQUETA_ITINERARIO, urlItinerario } from "./enlace-correo";

const URL_IT = "https://tp.test/itinerario/SOL-1?e=1&s=2";
const idiomas = ["es", "en", "pt", "fr", "de", "it"] as const;

describe("el itinerario en los correos", () => {
  it("REQ-12495: el enlace va firmado y sin llave no sale", async () => {
    const u = await urlItinerario("SOL-1", { LINK_SECRET: "k", SITE_URL: "https://tp.test/" }, new Date("2027-01-01T00:00:00Z"));
    expect(u).toMatch(/^https:\/\/tp\.test\/itinerario\/SOL-1\?e=\d+&s=.+/);
    expect(await urlItinerario("SOL-1", {}, new Date())).toBeNull();
  });
  it.each(idiomas)("REQ-12495: en %s salen los tres correos con el enlace", (lang) => {
    const confirmada = correoRespaldo({ estado: "confirmada", folio: "SOL-1", telefono: "", idioma: lang, nombre: "Ana", email: "a@b.c", viaje: "V", itinerarioHref: URL_IT }, "l")!;
    const recordatorio = correoRecordatorio({ lang, variante: "dayOf", ref: "SOL-1", firstName: "Ana", tourTitle: "V", optionName: null, fecha: "2027-01-02", hora: "10:00", proveedor: "tangol", confirmacion: null,
      puntoEncuentro: null, mapsUrl: null, recogida: null, duracion: null, queLlevar: [], horasCancelacion: null, calendario: null, logoUrl: "l", itinerario: URL_IT });
    const freetour = buildBookingConfirmationEmail({ lang, refNumber: "1", firstName: "Ana", tourTitle: "V", provider: "G", eventDate: "2027-01-10 08:00:00", duration: "2 h", tourLanguage: "es", adults: 2, children: 0, meetingPoint: null, manageUrl: "https://tp.test/reserva/x", logoUrl: "l", mapsUrl: null, contact: {}, itinerarioUrl: URL_IT });
    for (const m of [confirmada, recordatorio, freetour]) {
      expect(m.text).toContain(`${ETIQUETA_ITINERARIO[lang]}: ${URL_IT}`);
      expect(m.html).toContain(ETIQUETA_ITINERARIO[lang]);
    }
  });
  it("REQ-12495: una rechazada no lleva itinerario", () => {
    expect(correoRespaldo({ estado: "rechazada", folio: "SOL-1", telefono: "", idioma: "es", nombre: "Ana", email: "a@b.c", viaje: "V", itinerarioHref: URL_IT }, "l")!.text).not.toContain(URL_IT);
  });
});

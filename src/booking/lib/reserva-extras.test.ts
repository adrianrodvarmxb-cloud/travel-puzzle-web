import { describe, it, expect } from "vitest";
import { antesDeIr, extrasCopy, mensajeGuiaPerdido, reservaLang, RESERVA_LANGS, voucherHref } from "./reserva-extras";
import { voucherReserva } from "./voucher-reserva";

const base = {
  refNumber: "ABC123", titular: "Ana López", tour: "Free tour por el Centro", operador: "Guías CDMX", when: "28 de diciembre de 2026, 10:00",
  duration: "2:30", tourLang: "Español", people: "2 adultos", meetingPoint: "Zócalo", mapsUrl: "https://www.google.com/maps/search/?api=1&query=19.4,-99.1",
  free: true, manageUrl: "https://travelpuzzle.com.mx/reserva/tok", logoUrl: "https://travelpuzzle.com.mx/brand/logo.png", whatsapp: "525536490320",
} as const;

describe("reserva por enlace: extras de referentes", () => {
  it("REQ-10642: idioma desconocido cae en español y los 6 idiomas tienen todos sus textos", () => {
    expect(reservaLang("xx")).toBe("es");
    expect(reservaLang(null)).toBe("es");
    expect(reservaLang("fr")).toBe("fr");
    for (const l of RESERVA_LANGS) for (const v of Object.values(extrasCopy(l))) expect(v.trim().length).toBeGreaterThan(3);
  });

  it("REQ-10642: «Antes de ir» lleva la propina solo en free tours (REQ-812)", () => {
    expect(antesDeIr("es", true)).toHaveLength(3);
    expect(antesDeIr("es", true)[2]).toMatch(/propina/);
    expect(antesDeIr("es", false).join(" ")).not.toMatch(/propina/);
    expect(antesDeIr("en", false).join(" ")).not.toMatch(/tip|fair/i);
  });

  it("REQ-10642: «¿No encuentras a tu guía?» manda a Mila con el número de reserva, nunca a un teléfono del operador", () => {
    expect(mensajeGuiaPerdido("es", "ABC123", "Free tour")).toBe("Hola Mila, tengo la reserva ABC123 (Free tour) y no encuentro a mi guía.");
    expect(mensajeGuiaPerdido("fr", "ABC123", null)).toMatch(/^Hi Mila, I have booking ABC123 and I can't find my guide\.$/);
    expect(extrasCopy("es").guideStep2).toMatch(/Mila/);
  });

  it("REQ-10642: el enlace del voucher usa el mismo token privado", () => {
    expect(voucherHref("a/b")).toBe("/reserva/a%2Fb/voucher");
  });
});

describe("voucher de la reserva por enlace", () => {
  it("REQ-10642: trae número, tour, «Servicio operado en destino por», fecha, personas, titular, punto con mapa y pie legal", () => {
    const { html, subject } = voucherReserva({ ...base, lang: "es" });
    expect(subject).toBe("Tu voucher · ABC123");
    for (const s of ["ABC123", "Free tour por el Centro", "Servicio operado en destino por", "Guías CDMX", "28 de diciembre de 2026, 10:00", "2 adultos", "Ana López", "Zócalo", "Ver en el mapa", "Antes de ir", "¿No encuentras a tu guía?", "Gestionar mi reserva", "RNT"]) {
      expect(html).toContain(s.replace(/'/g, "&#39;"));
    }
    expect(html).toContain("wa.me/525536490320");
    expect(html).toMatch(/propina/);
  });

  it("REQ-10642: sin nombre de operador no inventa la línea; con precio no menciona propina", () => {
    const { html } = voucherReserva({ ...base, lang: "es", operador: null, free: false });
    expect(html).not.toContain("Servicio operado en destino por");
    expect(html).not.toMatch(/propina/);
  });

  it("REQ-10642: en francés el voucher sale con sus textos y el pie en inglés", () => {
    const { html } = voucherReserva({ ...base, lang: "fr" });
    expect(html).toContain("Votre voucher");
    expect(html).toContain("Point de rendez-vous");
    expect(html).toContain('lang="en"');
  });

  it("REQ-10642: nunca escapa sin sanear lo que viene de la base", () => {
    const { html } = voucherReserva({ ...base, lang: "es", tour: "<script>x</script>" });
    expect(html).not.toContain("<script>x</script>");
  });
});

describe("idioma de la reserva en la primera visita", () => {
  it("REQ-10604: manda la cookie o la URL; sin ellas, el idioma del navegador; si no lo tenemos, español", async () => {
    const { reservaLangFrom } = await import("./reserva-extras");
    expect(reservaLangFrom({ routeLang: "fr", fromCookieOrUrl: true, acceptLanguage: "en-US,en;q=0.9" })).toBe("fr");
    expect(reservaLangFrom({ routeLang: "es", fromCookieOrUrl: false, acceptLanguage: "en-US,en;q=0.9" })).toBe("en");
    expect(reservaLangFrom({ routeLang: "es", fromCookieOrUrl: false, acceptLanguage: "ja-JP,de;q=0.8" })).toBe("de");
    expect(reservaLangFrom({ routeLang: "es", fromCookieOrUrl: false, acceptLanguage: "ja-JP" })).toBe("es");
    expect(reservaLangFrom({ routeLang: "es", fromCookieOrUrl: false, acceptLanguage: null })).toBe("es");
  });
});

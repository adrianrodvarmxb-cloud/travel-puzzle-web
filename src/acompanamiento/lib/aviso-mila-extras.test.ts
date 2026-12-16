import { describe, it, expect } from "vitest";
import { fotoDelViaje, enlaceAviso, extrasAvisoMila } from "./aviso-mila-extras";

const SITE = "https://travelpuzzle.com.mx";

describe("REQ-11415 · REQ-11416: foto y enlace del aviso a Mila (plantillas v2 con foto y botón)", () => {
  it("REQ-11415: la primera foto del viaje en R2 como URL absoluta del sitio", () => {
    expect(fotoDelViaje([{ key: "trips/1797-abc.jpg", alt: "x" }], SITE)).toBe(`${SITE}/api/viajes/foto/trips/1797-abc.jpg`);
    expect(fotoDelViaje('[{"key":"trips/1-a.png"}]', `${SITE}/`)).toBe(`${SITE}/api/viajes/foto/trips/1-a.png`);
  });
  it("REQ-11415: una URL https completa pasa tal cual; lo demás no", () => {
    expect(fotoDelViaje([{ key: "https://img.tangol.com/a.jpg" }], SITE)).toBe("https://img.tangol.com/a.jpg");
    expect(fotoDelViaje([{ key: "http://inseguro.com/a.jpg" }], SITE)).toBeUndefined();
    expect(fotoDelViaje([{ key: "../secreto" }], SITE)).toBeUndefined();
    expect(fotoDelViaje([], SITE)).toBeUndefined();
    expect(fotoDelViaje("no-json", SITE)).toBeUndefined();
    expect(fotoDelViaje([{ key: "trips/1-a.png" }], "")).toBeUndefined();
  });
  it("REQ-11416: reseña con su enlace firmado (ruta relativa); lo demás a Mi cuenta; sin botón en rechazada", () => {
    const firmado = `${SITE}/resenas/viaje?ref=SOL-20261216-AB12&exp=1797000000000&sig=abc_-123`;
    expect(enlaceAviso("resena", firmado, SITE)).toBe("resenas/viaje?ref=SOL-20261216-AB12&exp=1797000000000&sig=abc_-123");
    expect(enlaceAviso("resena", "https://otro.com/x", SITE)).toBeUndefined();
    expect(enlaceAviso("resena", null, SITE)).toBeUndefined();
    expect(enlaceAviso("confirmada", null, SITE)).toBe("mi-cuenta/reservas");
    expect(enlaceAviso("rechazada", null, SITE)).toBeUndefined();
  });
  it("REQ-11415: junta lo que sirve", () => {
    expect(extrasAvisoMila({ estado: "recibida", imagesJson: [{ key: "trips/1-a.jpg" }], siteUrl: SITE }))
      .toEqual({ foto: `${SITE}/api/viajes/foto/trips/1-a.jpg`, enlace: "mi-cuenta/reservas" });
    expect(extrasAvisoMila({ estado: "vencida", siteUrl: SITE })).toEqual({});
  });
});

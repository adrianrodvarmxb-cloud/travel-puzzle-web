import { describe, expect, it } from "vitest";
import { COMPARTIR_GUARDAR_ON, alternarFavorito, leerFavoritos, enlaceConEleccion, urlWhatsapp } from "./compartir";

describe("REQ-10930: compartir y guardar en la ficha", () => {
  it("REQ-10930: sigue apagado hasta el OK visual", () => {
    expect(COMPARTIR_GUARDAR_ON).toBe(false);
  });
  it("REQ-10930: el mensaje de WhatsApp lleva el título y el enlace con la fecha y las personas", () => {
    const href = urlWhatsapp("Coliseo", "https://travelpuzzle.com.mx/destinos/x?fecha=2027-01-05&adultos=2");
    expect(decodeURIComponent(href)).toBe("https://wa.me/?text=Coliseo https://travelpuzzle.com.mx/destinos/x?fecha=2027-01-05&adultos=2");
  });
  it("REQ-10930: guardar agrega y vuelve a quitar el favorito", () => {
    expect(alternarFavorito(["/a"], "/b")).toEqual(["/a", "/b"]);
    expect(alternarFavorito(["/a", "/b"], "/b")).toEqual(["/a"]);
  });
  it("REQ-10930: un favorito guardado roto no tumba la ficha", () => {
    expect(leerFavoritos("{mal")).toEqual([]);
    expect(leerFavoritos('{"a":1}')).toEqual([]);
    expect(leerFavoritos('["/a",3]')).toEqual(["/a"]);
    expect(leerFavoritos(null)).toEqual([]);
  });
  it("REQ-10930: el enlace lleva lo elegido en el panel y pisa lo que traía la URL", () => {
    const href = enlaceConEleccion("https://x.mx/d/coliseo?utm_source=wa&adultos=1&ninos=3", { date: "2027-02-05", optionId: "vip", adults: 2, children: 0, addonIds: [] });
    expect(href).toBe("https://x.mx/d/coliseo?utm_source=wa&adultos=2&ninos=0&fecha=2027-02-05&opcion=vip");
  });
  it("REQ-10930: sin fecha ni opción elegidas no viajan vacías, y sin elección el enlace no cambia", () => {
    expect(enlaceConEleccion("https://x.mx/d/a?fecha=2027-01-05", { date: "", optionId: "", adults: 2, children: 1, addonIds: [] })).toBe("https://x.mx/d/a?adultos=2&ninos=1");
    expect(enlaceConEleccion("https://x.mx/d/a?fecha=2027-01-05", null)).toBe("https://x.mx/d/a?fecha=2027-01-05");
  });
});

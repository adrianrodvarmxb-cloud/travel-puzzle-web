import { describe, it, expect } from "vitest";
import { tituloSinGratuito } from "./titulo-free-tour";

describe("REQ-11573: títulos de free tours sin «gratuito»", () => {
  it("REQ-11573: casos reales de producción (es)", () => {
    expect(tituloSinGratuito("Descubre Tallin: visita guiada gratuita por el casco antiguo")).toBe("Descubre Tallin: free tour por el casco antiguo");
    expect(tituloSinGratuito("Visita gratuita al Parque del Retiro")).toBe("Free tour al Parque del Retiro");
    expect(tituloSinGratuito("Recorrido a pie gratuito: Madrid de los Austrias")).toBe("Free tour a pie: Madrid de los Austrias");
    expect(tituloSinGratuito("Recorrido gratuito por el Madrid secreto")).toBe("Free tour por el Madrid secreto");
    expect(tituloSinGratuito("Tallin alemán: recorrido gratuito a pie a través de los siglos")).toBe("Tallin alemán: free tour a pie a través de los siglos");
    expect(tituloSinGratuito("Saint-Michel, centro histórico de París Visita gratuita")).toBe("Saint-Michel, centro histórico de París Free tour");
    expect(tituloSinGratuito("Visita guiada gratuita por Coyoacán: el barrio de Frida Kahlo, arte e historia")).toBe("Free tour por Coyoacán: el barrio de Frida Kahlo, arte e historia");
  });
  it("REQ-11573: otros idiomas del sitio", () => {
    expect(tituloSinGratuito("Visite guidée gratuite de Mpika")).toBe("Free tour de Mpika");
    expect(tituloSinGratuito("Passeio gratuito pelo centro histórico")).toBe("Free tour pelo centro histórico");
    expect(tituloSinGratuito("Tour gratuito di Roma antica")).toBe("Free tour di Roma antica");
    expect(tituloSinGratuito("Kostenlose Führung durch die Altstadt")).toBe("Free tour durch die Altstadt");
  });
  it("REQ-11573: la palabra suelta se quita y no se duplica «free tour»", () => {
    expect(tituloSinGratuito("Recorrido medieval gratuito por Toledo")).toBe("Recorrido medieval por Toledo");
    expect(tituloSinGratuito("Free tour: visita gratuita por Lima")).toBe("Free tour por Lima");
  });
  it("REQ-11573: un título sin la palabra no cambia", () => {
    for (const t of ["Free tour por Bilbao Casco Antiguo", "Free walking tour of Prague", "Tour privado por Cusco", ""]) expect(tituloSinGratuito(t)).toBe(t);
  });
  it("REQ-11573: ningún resultado conserva gratis/gratuito/kostenlos", () => {
    const all = ["Visita guiada gratuita", "visita gratuita", "Paseo gratis por Sevilla", "Visite gratuite à pied", "kostenloser Rundgang"].map(tituloSinGratuito);
    for (const t of all) expect(t).not.toMatch(/gratu|gratis|kostenlos/i);
  });
});

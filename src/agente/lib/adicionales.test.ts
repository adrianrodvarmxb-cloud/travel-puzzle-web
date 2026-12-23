import { describe, expect, it } from "vitest";
import { ADICIONALES, adicionalesDe } from "./adicionales";

describe("adicionales para Mila", () => {
  it("REQ-12287: Holafly va con su liga y su código", () => {
    const h = ADICIONALES.opciones.find((o) => o.nombre === "Holafly");
    expect(h?.enlace).toBe("https://holafly.sjv.io/yZ70B3");
    expect(h?.detalle).toContain("TRAVELPUZZLE");
  });
  it("REQ-12287: todas las opciones llevan liga https", () => {
    for (const o of ADICIONALES.opciones) expect(o.enlace).toMatch(/^https:\/\//);
  });
});

describe("por destino", () => {
  it("REQ-12290: Japón trae Airalo y Kiwitaxi además de los fijos", async () => {
    const a = await adicionalesDe({ country: { code: "JP" }, city: { slug: "tokio", name: "Tokio" } }, "https://t.mx");
    const nombres = a.opciones.map((o) => o.nombre);
    expect(nombres).toEqual(expect.arrayContaining(["Holafly", "Airalo", "Kiwitaxi"]));
    for (const o of a.opciones) expect(o.enlace).toMatch(/^https:\/\//);
  });
  it("REQ-12290: en Cuba no se ofrece Holafly", async () => {
    const a = await adicionalesDe({ country: { code: "CU" }, city: { slug: "la-habana", name: "La Habana" } }, "https://t.mx");
    expect(a.opciones.map((o) => o.nombre)).not.toContain("Holafly");
  });
});

import { describe, expect, it } from "vitest";
import { CART_LANGS } from "./copy";
import { PASO_CONFIRMA_ON, teArmamos } from "./te-armamos";

describe("REQ-11649: «Te armamos tu viaje» en Arma tu viaje", () => {
  it("REQ-11649: en los 6 idiomas, con título y pasos con texto", () => {
    for (const l of CART_LANGS) {
      const v = teArmamos(l, { mila: true, confirma: true });
      expect(v.title.length).toBeGreaterThan(5);
      expect(v.steps).toHaveLength(4);
      for (const s of v.steps) expect(s.title && s.text).toBeTruthy();
      expect(v.milaButton.length).toBeGreaterThan(5);
    }
    expect(teArmamos("es", { mila: true, confirma: false }).title).toBe("Te armamos tu viaje");
  });

  it("REQ-11649: solo promete lo que está encendido (sin Mila no sale el paso 3; sin confirmación no sale el 4)", () => {
    expect(teArmamos("es", { mila: false, confirma: false }).steps.map((s) => s.n)).toEqual([1, 2]);
    expect(teArmamos("es", { mila: true, confirma: false }).steps.map((s) => s.n)).toEqual([1, 2, 3]);
    // Mila escribe a clientes reales solo en «prueba» (números del PO): el paso 4 sigue apagado.
    expect(PASO_CONFIRMA_ON).toBe(false);
  });

  it("REQ-11649: idioma desconocido cae a español y no promete cosas que no existen", () => {
    const v = teArmamos("xx", { mila: true, confirma: false });
    expect(v.title).toBe("Te armamos tu viaje");
    const todo = JSON.stringify(v);
    expect(todo).not.toMatch(/garantiza|reembols|gratis|24 h/i);
  });
});

describe("REQ-11659: el paso 1 dice lo que hace el mapa (como Viator y GetYourGuide)", () => {
  it("REQ-11659: el mapa sirve para explorar y se agrega desde la ficha; nunca «agrega desde el mapa»", () => {
    expect(teArmamos("es", { mila: false, confirma: false }).steps[0].text).toBe("Explora cada ciudad en el mapa y agrega sus experiencias desde su ficha.");
    expect(teArmamos("en", { mila: false, confirma: false }).steps[0].text).toBe("Explore each city on the map and add its experiences from their listing.");
    for (const l of CART_LANGS) expect(teArmamos(l, { mila: false, confirma: false }).steps[0].text).not.toMatch(/o desde|or from|ou pela|ou depuis|o dalla|oder die/);
  });
});

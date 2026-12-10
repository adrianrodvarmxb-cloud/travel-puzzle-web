// REQ-11178: npx vitest run src/contact/lib/whatsapp-handoff.test.ts
import { describe, it, expect } from "vitest";
import { prefillContacto, waConMensaje } from "./whatsapp-handoff";

describe("REQ-11178: /contacto sigue por WhatsApp con Mila", () => {
  it("REQ-11178: el mensaje prellenado lleva nombre, tema y lo que escribió (como el caso de Guillermo, 8-12-2026)", () => {
    const t = prefillContacto({ name: "Guillermo Arrigunaga", topicLabel: "Quiero armar un viaje", message: "Hola, vivo en Mérida.\nQuisiera información de paquetes." }, "es");
    expect(t).toBe("Hola Travel Puzzle, soy Guillermo. Quiero armar un viaje: Hola, vivo en Mérida. Quisiera información de paquetes.");
  });
  it("REQ-11178: en inglés y sin nombre", () => {
    expect(prefillContacto({ name: "", topicLabel: "I have a booking", message: "x" }, "en")).toBe("Hi Travel Puzzle. I have a booking: x");
  });
  it("REQ-11178: recorta un mensaje largo", () => {
    expect(prefillContacto({ name: "A", topicLabel: "", message: "a".repeat(900) }, "es").length).toBeLessThan(540);
  });
  it("REQ-11178: cambia el texto del enlace wa.me y conserva el número; otro dominio o vacío → null", () => {
    expect(waConMensaje("https://wa.me/5215536490320?text=Hola", "Hola, soy Ana")).toBe("https://wa.me/5215536490320?text=Hola%2C%20soy%20Ana");
    expect(waConMensaje("https://evil.example/5215536490320", "x")).toBeNull();
    expect(waConMensaje(null, "x")).toBeNull();
  });
});

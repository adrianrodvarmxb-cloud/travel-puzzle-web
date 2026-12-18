import { describe, expect, it } from "vitest";
import { withoutOperatorInMeeting, withoutPriceDisclaimerNotes } from "./operator";

describe("REQ-11462 / REQ-11463 / REQ-11464: el operador se nombra como los referentes (solo «Operado por» y el voucher)", () => {
  it("REQ-11462: «Preséntate con el anfitrión de Extime Travel» → «Preséntate con tu guía»", () => {
    expect(withoutOperatorInMeeting("Preséntate con el anfitrión de Extime Travel.", "Extime Travel")).toBe("Preséntate con tu guía.");
    expect(withoutOperatorInMeeting("Plaza Mayor\nPreséntate con el personal de Tangol 15 min antes.", "Tangol")).toBe("Plaza Mayor\nPreséntate con tu guía 15 min antes.");
    expect(withoutOperatorInMeeting("Meet the host from Extime Travel.", "Extime Travel")).toBe("Meet the host from Extime Travel.");
    expect(withoutOperatorInMeeting("Meet with the host from Extime Travel.", "Extime Travel")).toBe("Meet with your guide.");
  });
  it("REQ-11462: sin operador o sin texto, igual", () => {
    expect(withoutOperatorInMeeting("Preséntate con el anfitrión de Extime Travel.", null)).toBe("Preséntate con el anfitrión de Extime Travel.");
    expect(withoutOperatorInMeeting(null, "Extime Travel")).toBeNull();
  });
  it("REQ-11463: quita las notas de tarifas variables o dinámicas y deja las demás", () => {
    const notas = [
      "Precio público en EUR del programa de Extime Travel; el operador aplica tarifas variables, así que lo confirmamos al cotizar.",
      "Precio público por persona en EUR. Puede variar por tarifa dinámica del operador; lo confirmamos al cotizar.",
      "Niños de 4 a 11 años; fuera de ese rango, consulta.",
      "Precio por persona en USD.",
    ];
    expect(withoutPriceDisclaimerNotes(notas)).toEqual([notas[2], notas[3]]);
  });
});

import { withoutOperatorName } from "./operator";
describe("REQ-11464: el nombre del operador sale de los textos de la ficha (queda solo en «Operado por»)", () => {
  it("REQ-11464: textos reales de Big Bus, Fantástica China y Extime", () => {
    expect(withoutOperatorName("Recorre Sydney con boletos de Big Bus (24 o 48 horas).", "Big Bus Tours", "es")).toBe("Recorre Sydney con boletos del operador (24 o 48 horas).");
    expect(withoutOperatorName("a bordo del autobús panorámico de Big Bus Tours.", "Big Bus Tours", "es")).toBe("a bordo del autobús panorámico del operador.");
    expect(withoutOperatorName("Precio publicado por Big Bus en su sitio.", "Big Bus Tours", "es")).toBe("Precio publicado por el operador en su sitio.");
    expect(withoutOperatorName("tour regular operado por Fantástica China.", "Fantástica China", "es")).toBe("tour regular operado localmente.");
    expect(withoutOperatorName("Agencia Extime Travel, Place des Pyramides", "Extime Travel", "es")).toBe("Agencia del operador, Place des Pyramides");
    expect(withoutOperatorName("En la agencia de Extime Travel, a dos pasos del Louvre.", "Extime Travel", "es")).toBe("En la agencia del operador, a dos pasos del Louvre.");
  });
  it("REQ-11464: sin operador, igual", () => {
    expect(withoutOperatorName("Boletos de Big Bus.", null, "es")).toBe("Boletos de Big Bus.");
  });
});

describe("REQ-11463 (auditoría de costos 17 dic): sin avisos de ajuste de precio ni «confirmamos antes de cobrar» dentro de una nota", () => {
  it("REQ-11463: quita solo la oración de ajuste de precio y deja el resto de la nota", () => {
    const n = "Hoteles previstos o similares de la misma categoría. El orden de las visitas puede cambiar sin alterar el contenido. El operador puede ajustar el precio por tipo de cambio, impuestos o combustible; te confirmamos el precio final antes de cobrar.";
    expect(withoutPriceDisclaimerNotes([n])).toEqual(["Hoteles previstos o similares de la misma categoría. El orden de las visitas puede cambiar sin alterar el contenido."]);
  });
  it("REQ-11463: quita «confirmamos disponibilidad … y el precio final de tu fecha antes de cobrar» y deja el cierre de reservas", () => {
    const n = "Reserva bajo solicitud: confirmamos disponibilidad (en un máximo de 48 horas) y el precio final de tu fecha antes de cobrar. Las reservas cierran 21 días antes de la llegada.";
    expect(withoutPriceDisclaimerNotes([n])).toEqual(["Las reservas cierran 21 días antes de la llegada."]);
  });
  it("REQ-11463: en inglés también, y una nota que queda vacía desaparece", () => {
    expect(withoutPriceDisclaimerNotes(["The operator may adjust the price for exchange rate, taxes or fuel; we confirm the final price before charging.", "Bring a hat."])).toEqual(["Bring a hat."]);
  });
});

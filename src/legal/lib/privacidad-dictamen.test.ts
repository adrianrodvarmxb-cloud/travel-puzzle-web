import { describe, it, expect } from "vitest";
import { PRIVACIDAD_INTEGRAL } from "./privacidad";

// REQ-10791 REQ-10792 REQ-10785 · Textos del dictamen del abogado (19-11-2026), copiados tal cual.
const PLAZO_ARCO =
  "Travel Puzzle comunicará al titular la determinación adoptada en un plazo máximo de veinte (20) días hábiles contados desde la fecha en que se recibió la solicitud completa y, de resultar procedente, la hará efectiva dentro de los quince (15) días hábiles siguientes, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares vigente.";

describe("Aviso de privacidad · dictamen del abogado", () => {
  it("REQ-10791: el plazo ARCO es §D literal (20 + 15 días hábiles), sin el «15 días» anterior", () => {
    expect(PRIVACIDAD_INTEGRAL).toContain(PLAZO_ARCO);
    expect(PRIVACIDAD_INTEGRAL).not.toMatch(/respuesta a su solicitud\?\n15 días\n/);
  });

  it("REQ-10792: las transferencias al operador se informan como necesarias y sin casilla", () => {
    expect(PRIVACIDAD_INTEGRAL).toContain(
      "Estas transferencias son necesarias para cumplir el servicio que contrata, por lo que no requieren su consentimiento.",
    );
  });

  it("REQ-10785: tp_cart se informa en /privacidad como cookie técnica estrictamente necesaria (dictamen punto 1), sin casilla", () => {
    const rastreo = PRIVACIDAD_INTEGRAL.split("## El uso de tecnologías de rastreo en nuestro portal de internet")[1] ?? "";
    expect(rastreo).toContain("tp_cart");
    expect(rastreo).toContain("«Arma tu viaje»");
    expect(rastreo).toContain("sin datos personales");
    expect(rastreo).toContain("estrictamente necesaria, no requiere consentimiento previo");
    expect(PRIVACIDAD_INTEGRAL).not.toMatch(/casilla[^.]*tp_cart|tp_cart[^.]*casilla/);
  });

  it("REQ-12240: el registro de búsquedas se informa con el texto aprobado (Consulta Legal 23-12, OK del PO)", () => {
    expect(PRIVACIDAD_INTEGRAL).toContain("## Registro de búsquedas en el sitio\nCuando usa el buscador de tours, contamos por día las palabras que se buscan, el número de resultados y la posición del resultado elegido. Este registro no guarda su nombre, cuenta, dirección IP ni cookies. Antes de guardarlo descartamos lo que parezca un correo electrónico, un teléfono o un número de reservación; las búsquedas poco repetidas se borran a los 30 días y el resto a los 400. Lo usamos únicamente para mejorar el buscador. Le pedimos no escribir datos personales en él.\n");
    expect(PRIVACIDAD_INTEGRAL).toContain("Última actualización de este aviso de privacidad: diciembre de 2026");
  });
  it("REQ-12473: informa qué recibe Travel Puzzle cuando se usa en cualquier asistente de IA", () => {
    expect(PRIVACIDAD_INTEGRAL).toContain("\n## Consultas desde asistentes de inteligencia artificial\nSi usa Travel Puzzle en un asistente de inteligencia artificial (por ejemplo ChatGPT, Claude o Perplexity), recibimos lo que busca solo para responderle; no lo guardamos. Su conversación la trata el asistente según su propio aviso.\n## ");
  });
});

import { describe, expect, it } from "vitest";
import { LADAS, LADA_DEFECTO, aE164, banderaEmoji, separarTelefono } from "./lada";
import { opcionesLada, textosLada } from "./lada-opciones";
import { LADA_NOMBRES } from "./lada-nombres";

describe("lada del celular (pedido del PO, 16-12-2026)", () => {
  it("REQ-11680: México es el país por defecto y va primero en la lista, en los 6 idiomas", () => {
    expect(LADA_DEFECTO).toBe("MX");
    for (const lang of ["es", "en", "pt", "fr", "de", "it"]) {
      const ops = opcionesLada(lang);
      expect(ops[0]).toMatchObject({ iso: "MX", lada: "52", bandera: "🇲🇽" });
      expect(ops).toHaveLength(Object.keys(LADAS).length);
    }
    expect(opcionesLada("es")[0].nombre).toBe("México");
    expect(opcionesLada("en")[0].nombre).toBe("Mexico");
    expect(opcionesLada("xx")[0].nombre).toBe("México");
  });

  it("REQ-11680: cada país del selector tiene nombre en cada idioma y no se repite", () => {
    for (const lista of Object.values(LADA_NOMBRES)) {
      const isos = lista.split("|").map((p) => p.split(":")[0]);
      expect(new Set(isos).size).toBe(isos.length);
      expect([...isos].sort()).toEqual(Object.keys(LADAS).sort());
    }
  });

  it("REQ-11680: guarda México en E.164 con 10 dígitos, sin espacios ni guiones", () => {
    expect(aE164("MX", "33 1234 5678")).toBe("+523312345678");
    expect(aE164("MX", "(55) 1234-5678")).toBe("+525512345678");
    expect(aE164("MX", "044 55 1234 5678")).toBe("+525512345678");
    expect(aE164("MX", "1 55 1234 5678")).toBe("+525512345678");
    expect(aE164("MX", "55 1234 567")).toBeNull();
    expect(aE164("MX", "")).toBeNull();
  });

  it("REQ-11680: otros países: quita el 0 nacional salvo Italia; +1 pide 10 dígitos", () => {
    expect(aE164("AR", "011 4123 4567")).toBe("+541141234567");
    expect(aE164("ES", "612 345 678")).toBe("+34612345678");
    expect(aE164("GB", "07911 123456")).toBe("+447911123456");
    expect(aE164("IT", "06 1234 5678")).toBe("+390612345678");
    expect(aE164("US", "(212) 555-0123")).toBe("+12125550123");
    expect(aE164("CA", "1 416 555 0123")).toBe("+14165550123");
    expect(aE164("US", "555 0123")).toBeNull();
    expect(aE164("ZZ", "5512345678")).toBeNull();
    expect(aE164("CO", "300 123 45678 90123 456")).toBeNull(); // más de 15 dígitos en total
  });

  it("REQ-11680: un número pegado con + o 00 cambia el país solo; con lada compartida se queda el país elegido", () => {
    expect(separarTelefono("+52 33 1234 5678")).toEqual({ iso: "MX", nacional: "3312345678" });
    expect(separarTelefono("0034 612 345 678")).toEqual({ iso: "ES", nacional: "612345678" });
    expect(separarTelefono("+1 416 555 0123", "CA")).toEqual({ iso: "CA", nacional: "4165550123" });
    expect(separarTelefono("+1 212 555 0123", "MX")).toEqual({ iso: "US", nacional: "2125550123" });
    expect(separarTelefono("+593 99 123 4567")).toEqual({ iso: "EC", nacional: "991234567" });
    expect(separarTelefono("33 1234 5678")).toBeNull();
  });

  it("REQ-11680: bandera y avisos", () => {
    expect(banderaEmoji("ar")).toBe("🇦🇷");
    expect(banderaEmoji("x")).toBe("");
    expect(textosLada("es", "MX").aviso).toBe("Escribe los 10 dígitos de tu celular.");
    expect(textosLada("en", "US").pais).toBe("Country code");
  });
});

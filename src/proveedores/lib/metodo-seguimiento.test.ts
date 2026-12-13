// REQ-11251: el seguimiento automático sigue el método de Adri (firma por proveedor y lo que nunca lleva un correo).
import { describe, expect, it } from "vitest";
import { firmaSeguimiento, revisarSeguimiento } from "./metodo-seguimiento";

describe("REQ-11251: firma según el proveedor, como en los correos ya enviados", () => {
  it("REQ-11251: Exotic y Tangol los firma Adri; Fantástica China y Extime, Claudia; en inglés cierra con «Kind regards»", () => {
    expect(firmaSeguimiento("tangol", "es")).toBe("Saludos cordiales,\n\nAdrián Rodvar\nDirector Growth Marketing · Travel Puzzle México\ntravelpuzzle.com.mx\n\nTravel Puzzle es parte de GRUPO VARROD · SABERHOY ESPODER");
    expect(firmaSeguimiento("exotic-escapes", "en")).toMatch(/^Kind regards,\n\nAdrián Rodvar/);
    expect(firmaSeguimiento("fantastica-china", "es")).toContain("Claudia Rodríguez\nFounder & CEO · Travel Puzzle México");
    expect(firmaSeguimiento("extime-travel", "es")).toContain("Claudia Rodríguez");
    expect(firmaSeguimiento("extime-travel", "es")).not.toContain("Mila");
    expect(firmaSeguimiento("tangol", "es")).not.toMatch(/\+52/); // PO: su firma sin teléfono
    expect(firmaSeguimiento("fantastica-china", "es")).toContain("+52 55 3649 0320 · travelpuzzle.com.mx");
  });
});

describe("REQ-11251: lo que nunca lleva un seguimiento (no se puede aprobar)", () => {
  it("REQ-11251: un recordatorio limpio pasa", () => {
    expect(revisarSeguimiento("Hola Zhou Fan:\nSolo nos faltan el PDF firmado y el Anexo 4 en su hoja membretada.\nSaludos cordiales,\n\nClaudia Rodríguez\n+52 55 3649 0320 · travelpuzzle.com.mx")).toEqual([]);
  });
  it("REQ-11251: decisión pendiente, abogado, netos, «versión final», fecha límite, montos y cuentas se marcan", () => {
    expect(revisarSeguimiento("Adjunto [DECISIÓN PENDIENTE DEL PO: fecha]")).toEqual(["tiene una decisión tuya pendiente"]);
    expect(revisarSeguimiento("Nuestro abogado revisó la cláusula 9")).toEqual(["menciona al abogado o notas internas"]);
    expect(revisarSeguimiento("Please confirm the net rates")).toEqual(["menciona netos, comisión o markup"]);
    expect(revisarSeguimiento("Les mandamos la versión final")).toEqual(["promete una «versión final» antes del cierre legal"]);
    expect(revisarSeguimiento("Deadline: Dec 20")).toEqual(["pone fecha límite (solo si tú la decides)"]);
    expect(revisarSeguimiento("El total es USD 1200")).toEqual(["trae un monto, cuenta o dato fiscal"]);
    expect(revisarSeguimiento("IBAN ES12 3456")).toEqual(["trae un monto, cuenta o dato fiscal"]);
  });
});

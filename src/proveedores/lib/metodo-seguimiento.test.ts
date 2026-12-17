// REQ-11251: el seguimiento automático sigue el método de Adri (firma por proveedor y lo que nunca lleva un correo).
import { describe, expect, it } from "vitest";
import { firmaSeguimiento, revisarSeguimiento } from "./metodo-seguimiento";

describe("REQ-11470: firma de Mila para todo proveedor (INC-039; REEMPLAZA la firma por proveedor de REQ-11251)", () => {
  it("REQ-11470: Tangol, Exotic, Fantástica China y Extime los firma Mila Sinclair-Moorhead, con la composición de Adri; en inglés «Kind regards»", () => {
    expect(firmaSeguimiento("tangol", "es")).toBe("Saludos cordiales,\n\nMila Sinclair-Moorhead\nComercial, equipo de Travel Puzzle\ntravelpuzzle.com.mx\nMensaje asistido por IA\n\nTravel Puzzle es parte de GRUPO VARROD · SABERHOY ESPODER");
    expect(firmaSeguimiento("exotic-escapes", "en")).toMatch(/^Kind regards,\n\nMila Sinclair-Moorhead/);
    for (const id of ["tangol", "exotic-escapes", "fantastica-china", "extime-travel", "freetour", "bemyguest", "proveedor-nuevo"]) {
      expect(firmaSeguimiento(id, "es")).not.toMatch(/Adri[áa]n|Claudia|Director Growth|Founder/);
    }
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

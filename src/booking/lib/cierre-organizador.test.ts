import { describe, it, expect } from "vitest";
import { correoDeCierre } from "./cierre-organizador";

describe("REQ-11361: correo cuando FREETOUR cierra la reserva", () => {
  it("REQ-11361: rechazada → rechazo; cancelada → «el organizador canceló»; otro estado → nada", () => {
    expect(correoDeCierre("rejected")).toEqual({ kind: "rejected" });
    expect(correoDeCierre("canceled")).toEqual({ kind: "canceled", byOrganizer: true });
    expect(correoDeCierre("Cancelled")).toEqual({ kind: "canceled", byOrganizer: true });
    expect(correoDeCierre("spam")).toBeNull();
  });
});

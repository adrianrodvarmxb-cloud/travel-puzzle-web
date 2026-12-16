import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sqlMarcarCanceladaPruebaReal } from "./prueba-real";

const yml = readFileSync(".github/workflows/tangol-prueba-real.yml", "utf8");

describe("REQ-11455: marcar cancelada en la base sin llamar a Tangol", () => {
  it("REQ-11455: el workflow ofrece la acción y ese camino no corre el script que llama a Tangol", () => {
    expect(yml).toContain("options: [reservar, consultar, marcar-cancelada]");
    const paso = yml.split("- name: Marcar cancelada sin llamar a Tangol")[1].split("- name:")[0];
    expect(paso).toContain("tangol-marcar-cancelada.ts");
    expect(paso).not.toContain("tangol-prueba-real.ts");
    expect(paso).toContain('[[ "$CONFIRMAR" == "SI" ]]');
    expect(yml).toContain("- name: Reserva real y cancelación\n        if: inputs.accion == 'reservar'");
  });
  it("REQ-11455: solo cambia el estado de la reserva de Tangol, nunca la solicitud ni el dinero", () => {
    const sql = sqlMarcarCanceladaPruebaReal({ referencia: "SOL-20261212-106D", confirmacion: "OX2528" })!;
    expect(sql.update).toMatch(/^UPDATE "OctoBooking" SET "status" = 'CANCELLED'/);
    expect(sql.update).toContain(`"provider" = 'tangol'`);
    expect(sql.update).not.toMatch(/UPDATE "TripRequest"|Payment|refund/i);
    expect(sqlMarcarCanceladaPruebaReal({ referencia: "SOL-1'; DROP", confirmacion: "OX2528" })).toBeNull();
  });
});

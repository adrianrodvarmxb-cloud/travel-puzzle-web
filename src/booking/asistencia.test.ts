import { describe, expect, it } from "vitest";
import { registrarAsistencia, type AsistenciaDeps } from "./asistencia";

const record = { refNumber: "6782-1-1", status: "active", eventUtcDate: "2026-12-24 10:00:00", tourExternalId: 6782, email: "ana@example.com", firstName: "Ana", purchaseLanguage: "en" };
function deps(over: Partial<AsistenciaDeps> = {}) {
  const log: unknown[][] = [];
  const d: AsistenciaDeps = {
    ahora: new Date("2026-12-24T13:00:00Z"),
    reserva: async () => record,
    duracion: async () => "2:00",
    guardar: async (ref, r) => { log.push(["guardar", ref, r.asistio]); return true; },
    cuenta: async () => ({ noFue: 1, total: 3 }),
    avisarPO: async (a) => { log.push(["po", a.asunto]); },
    correo: async (to, asunto) => { log.push(["correo", to, asunto]); },
    ...over,
  };
  return { d, log };
}

describe("REQ-12446: registrar la respuesta", () => {
  it("REQ-12446: «no fui» se guarda, avisa al PO y Mila escribe en el idioma de la compra", async () => {
    const { d, log } = deps();
    expect(await registrarAsistencia("t".repeat(20), { asistio: false, motivo: "tarde" }, d)).toBe("ok");
    expect(log).toEqual([["guardar", "6782-1-1", false], ["correo", "ana@example.com", "Shall we find another date for your tour?"], ["po", "No llegó al tour: 6782-1-1"]]);
  });
  it("REQ-12446: «sí fui» solo se guarda", async () => {
    const { d, log } = deps();
    await registrarAsistencia("t".repeat(20), { asistio: true }, d);
    expect(log.map((x) => x[0])).toEqual(["guardar"]);
  });
  it("REQ-12446: repetida, antes de tiempo, inválida o sin reserva no avisa", async () => {
    const no = { asistio: false, motivo: "otro" };
    const rep = deps({ guardar: async () => false });
    expect(await registrarAsistencia("t".repeat(20), no, rep.d)).toBe("already");
    expect(await registrarAsistencia("t".repeat(20), no, deps({ ahora: new Date("2026-12-24T09:00:00Z") }).d)).toBe("not_due");
    expect(await registrarAsistencia("t".repeat(20), {}, deps().d)).toBe("invalid");
    expect(await registrarAsistencia("corto", no, deps().d)).toBe("not_found");
    expect(rep.log).toEqual([]);
  });
});

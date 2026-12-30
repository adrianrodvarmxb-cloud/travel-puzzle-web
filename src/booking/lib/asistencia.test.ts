import { describe, expect, it } from "vitest";
import { ASISTENCIA_COPY, MOTIVOS, avisoNoFue, puedeResponder, validarAsistencia } from "./asistencia";
import { RESERVA_LANGS } from "./reserva-extras";

const b = { status: "active", eventUtcDate: "2026-12-24 10:00:00" };
const at = (s: string) => puedeResponder(b, "2:00", new Date(s));

describe("REQ-12446: ¿fuiste al tour?", () => {
  it("REQ-12446: se pregunta desde que termina y durante 14 días, solo en reservas activas", () => {
    expect([at("2026-12-24T11:59:00Z"), at("2026-12-24T12:00:00Z"), at("2027-01-07T12:00:00Z"), at("2027-01-07T12:01:00Z")]).toEqual([false, true, true, false]);
    expect(puedeResponder({ ...b, status: "canceled" }, "2:00", new Date("2026-12-24T13:00:00Z"))).toBe(false);
    expect(puedeResponder({ ...b, eventUtcDate: null }, null, new Date())).toBe(false);
  });
  it("REQ-12446: «no» exige un motivo de la lista; «sí» no lo guarda", () => {
    expect(validarAsistencia({ asistio: true, motivo: "tarde" })).toEqual({ asistio: true, motivo: null, nota: null });
    expect(validarAsistencia({ asistio: false, motivo: "guia", nota: "  no llegó  " })).toEqual({ asistio: false, motivo: "guia", nota: "no llegó" });
    expect(validarAsistencia({ asistio: false })).toBeNull();
    expect(validarAsistencia({ asistio: false, motivo: "x" })).toBeNull();
    expect(validarAsistencia({ asistio: "no" })).toBeNull();
    expect(validarAsistencia(null)).toBeNull();
    expect(validarAsistencia({ asistio: false, motivo: "otro", nota: "a".repeat(900) })?.nota).toHaveLength(500);
  });
  it("REQ-12446: el aviso al PO dice reserva, motivo y cuántos van del total", () => {
    const a = avisoNoFue("6782-1-1", "guia", null, { noFue: 2, total: 5 });
    expect(a.asunto).toContain("6782-1-1");
    expect(a.texto).toContain("El guía no llegó");
    expect(a.texto).toContain("2 de 5");
  });
  it("REQ-12446: textos en los 6 idiomas, con todos los motivos", () => {
    for (const l of RESERVA_LANGS) expect(MOTIVOS.every((m) => ASISTENCIA_COPY[l].motivos[m])).toBe(true);
  });
});

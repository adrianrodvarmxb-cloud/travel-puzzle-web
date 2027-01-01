// npx vitest run src/accounts/lib/sesion.test.ts
import { describe, it, expect } from "vitest";
import { sesionVigente } from "./sesion";

const admin = { id: "u1", role: "ADMIN" };
const hash = (h: string) => async () => h;

describe("REQ-12489: cambiar la contraseña cierra las sesiones del equipo (F52)", () => {
  it("REQ-12489: la sesión sigue mientras la contraseña es la misma y muere al cambiarla", async () => {
    const t = (await sesionVigente(admin, true, hash("vieja")))!;
    expect(await sesionVigente(t, false, hash("vieja"))).toEqual(t);
    expect(await sesionVigente(t, false, hash("nueva"))).toBeNull();
  });
  it("REQ-12489: una sesión de antes del cambio (sin huella) pide entrar otra vez", async () => {
    expect(await sesionVigente(admin, false, hash("x"))).toBeNull();
  });
  it("REQ-12489: los clientes no se consultan; si la base falla, la sesión del equipo no pasa", async () => {
    const falla = async () => { throw new Error("d1"); };
    expect(await sesionVigente({ id: "c", role: "CLIENT" }, false, falla)).toEqual({ id: "c", role: "CLIENT" });
    expect(await sesionVigente({ ...admin, pv: "vieja" }, false, falla)).toBeNull();
  });
});

import { describe, it, expect } from "vitest";
import { isAdmin } from "./admin";

describe("isAdmin", () => {
  it("solo cuentas con rol ADMIN", () => {
    expect(isAdmin({ user: { role: "ADMIN" } })).toBe(true);
    expect(isAdmin({ user: { role: "CLIENT" } })).toBe(false);
    expect(isAdmin(null)).toBe(false);
    expect(isAdmin({})).toBe(false);
  });
});

describe("REQ-1532: entrar con Google sin cuentas de cliente", () => {
  it("REQ-1532: con cuentas apagadas, un correo sin cuenta no se crea (deny)", async () => {
    const { googleSignInDecision } = await import("./admin");
    expect(googleSignInDecision({ exists: false, accountsEnabled: false })).toBe("deny");
  });
  it("REQ-1532: una cuenta que ya existe entra igual; con cuentas encendidas se crea", async () => {
    const { googleSignInDecision } = await import("./admin");
    expect(googleSignInDecision({ exists: true, accountsEnabled: false })).toBe("allow");
    expect(googleSignInDecision({ exists: true, accountsEnabled: true })).toBe("allow");
    expect(googleSignInDecision({ exists: false, accountsEnabled: true })).toBe("create");
  });
});

describe("REQ-1533: el rol ADMIN se confirma en la base", () => {
  it("REQ-1533: sesión ADMIN pero la base ya dice CLIENT → se niega", async () => {
    const { isAdminFresh } = await import("./admin");
    expect(await isAdminFresh({ user: { id: "u1", role: "ADMIN" } }, async () => "CLIENT")).toBe(false);
  });
  it("REQ-1533: sesión ADMIN y la base ADMIN → pasa; sin sesión o sin id no consulta", async () => {
    const { isAdminFresh } = await import("./admin");
    let calls = 0;
    const roleOf = async () => { calls++; return "ADMIN"; };
    expect(await isAdminFresh({ user: { id: "u1", role: "ADMIN" } }, roleOf)).toBe(true);
    expect(await isAdminFresh(null, roleOf)).toBe(false);
    expect(await isAdminFresh({ user: { role: "ADMIN" } }, roleOf)).toBe(false);
    expect(await isAdminFresh({ user: { id: "u2", role: "CLIENT" } }, roleOf)).toBe(false);
    expect(calls).toBe(1);
  });
  it("REQ-1533: usuario borrado (null) → se niega", async () => {
    const { isAdminFresh } = await import("./admin");
    expect(await isAdminFresh({ user: { id: "u1", role: "ADMIN" } }, async () => null)).toBe(false);
  });
});

describe("REQ-11293: la sesión del gestor solo vale desde el propio sitio (CSRF)", () => {
  it("REQ-11293: sin encabezado Origin (abrir una página del gestor) se permite", async () => {
    const { origenDelGestor } = await import("./admin");
    expect(origenDelGestor(null, "travelpuzzle.com.mx")).toBe(true);
  });
  it("REQ-11293: con Origin del mismo host (fetch del gestor) se permite, también con puerto en local", async () => {
    const { origenDelGestor } = await import("./admin");
    expect(origenDelGestor("https://travelpuzzle.com.mx", "travelpuzzle.com.mx")).toBe(true);
    expect(origenDelGestor("http://localhost:3000", "localhost:3000")).toBe(true);
  });
  it("REQ-11293: otro sitio, un subdominio, «null» (iframe aislado) u Origin roto se rechazan", async () => {
    const { origenDelGestor } = await import("./admin");
    for (const o of ["https://otro-sitio.com", "https://pasarela.travelpuzzle.com.mx", "https://travelpuzzle.com.mx.otro.com", "null", "no es url", ""])
      expect(origenDelGestor(o, "travelpuzzle.com.mx")).toBe(false);
  });
  it("REQ-11293: sin host conocido y con Origin, se rechaza", async () => {
    const { origenDelGestor } = await import("./admin");
    expect(origenDelGestor("https://travelpuzzle.com.mx", null)).toBe(false);
  });
});

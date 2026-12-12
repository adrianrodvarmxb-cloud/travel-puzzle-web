import { describe, expect, it } from "vitest";
import { crearEnlaces, firmarToken, hashNonce, igualesTiempoConstante, verificarToken } from "./token";

const S = "secreto-de-prueba";
const AHORA = Date.parse("2026-12-11T12:00:00.000Z");
const VENCE = AHORA + 24 * 3_600_000;
const tok = (url: string) => url.split("/").pop()!;

describe("enlace firmado de un solo uso (REQ-11256)", () => {
  it("REQ-11256: crea los dos enlaces con el mismo nonce; cada uno verifica su acción y folio", async () => {
    const e = await crearEnlaces(S, { base: "https://travelpuzzle.com.mx/api/reservas-proveedor/", folio: "TP-ABC", vence: VENCE, nonce: "n1" });
    expect(e.confirmar.startsWith("https://travelpuzzle.com.mx/api/reservas-proveedor/")).toBe(true);
    expect(e.tokenHash).toBe(await hashNonce("n1"));
    expect(e.tokenHash).not.toContain("n1");
    expect(await verificarToken(S, tok(e.confirmar), { ahora: AHORA, hashGuardado: e.tokenHash })).toEqual({ ok: true, folio: "TP-ABC", accion: "confirmar" });
    expect(await verificarToken(S, tok(e.rechazar), { ahora: AHORA, hashGuardado: e.tokenHash })).toEqual({ ok: true, folio: "TP-ABC", accion: "rechazar" });
  });

  it("REQ-11256: un solo uso: sin hash guardado (ya se usó) o con otro nonce, no sirve", async () => {
    const t = await firmarToken(S, { folio: "TP-ABC", accion: "confirmar", vence: VENCE, nonce: "n1" });
    expect(await verificarToken(S, t, { ahora: AHORA, hashGuardado: null })).toEqual({ ok: false, motivo: "usado" });
    expect(await verificarToken(S, t, { ahora: AHORA, hashGuardado: await hashNonce("n2") })).toEqual({ ok: false, motivo: "usado" });
  });

  it("REQ-11256: vencido, firma alterada, otro secreto o token roto no sirven", async () => {
    const t = await firmarToken(S, { folio: "TP-ABC", accion: "confirmar", vence: VENCE, nonce: "n1" });
    const h = await hashNonce("n1");
    expect(await verificarToken(S, t, { ahora: VENCE, hashGuardado: h })).toEqual({ ok: false, motivo: "vencido" });
    expect(await verificarToken("otro", t, { ahora: AHORA, hashGuardado: h })).toEqual({ ok: false, motivo: "firma" });
    // cambiar la acción en el cuerpo sin volver a firmar
    const [, sig] = t.split(".");
    const falso = btoa(`TP-ABC|rechazar|${VENCE}|n1`).replace(/=+$/, "");
    expect(await verificarToken(S, `${falso}.${sig}`, { ahora: AHORA, hashGuardado: h })).toEqual({ ok: false, motivo: "firma" });
    for (const malo of ["", "abc", "a.b.c", `${btoa("x|y")}.zz`]) expect((await verificarToken(S, malo, { ahora: AHORA, hashGuardado: h })).ok).toBe(false);
    expect(await verificarToken("", t, { ahora: AHORA, hashGuardado: h })).toEqual({ ok: false, motivo: "formato" });
  });

  it("REQ-11256: no firma sin secreto ni con separadores en el folio; comparación sin atajos por longitud", async () => {
    await expect(firmarToken("", { folio: "TP-A", accion: "confirmar", vence: VENCE, nonce: "n" })).rejects.toThrow();
    await expect(firmarToken(S, { folio: "TP|A", accion: "confirmar", vence: VENCE, nonce: "n" })).rejects.toThrow();
    expect(igualesTiempoConstante("abc", "abc")).toBe(true);
    expect(igualesTiempoConstante("abc", "abd")).toBe(false);
    expect(igualesTiempoConstante("abc", "abcd")).toBe(false);
  });
});

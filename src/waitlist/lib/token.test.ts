import { describe, expect, it } from "vitest";
import { hashToken, newToken, tokenShapeOk } from "./token";

describe("REQ-11409: enlaces de la lista de espera", () => {
  it("REQ-11409: el token tiene 43 caracteres base64url y en la base solo va su hash (64 hex), siempre igual para el mismo token", async () => {
    const t = newToken((a) => a.fill(7));
    expect(tokenShapeOk(t)).toBe(true);
    const h = await hashToken(t);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashToken(t)).toBe(h);
    expect(h).not.toContain(t);
    expect(await hashToken(newToken((a) => a.fill(8)))).not.toBe(h);
  });
  it("REQ-11409: formas inválidas no pasan", () => {
    for (const t of ["", "abc", "x".repeat(44), "a/".repeat(21) + "a", null, undefined]) expect(tokenShapeOk(t as string)).toBe(false);
  });
});

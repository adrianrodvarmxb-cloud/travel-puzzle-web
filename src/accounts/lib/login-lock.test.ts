import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { checkWithLock, LOCK_SEC, type LockStore } from "./login-lock";

function store() {
  const m = new Map<string, string>(); const ttl: (number | undefined)[] = [];
  const s: LockStore = { get: async (k) => m.get(k) ?? null, put: async (k, v, o) => { m.set(k, v); ttl.push(o?.expirationTtl); } };
  return { s, m, ttl };
}

describe("REQ-11005: bloqueo por correo en la entrada del gestor", () => {
  it("REQ-11005: tras 5 fallos ni la contraseña correcta entra, y el bloqueo vence a los 15 min", async () => {
    const { s, m, ttl } = store();
    for (let i = 0; i < 5; i++) expect(await checkWithLock("Equipo@x.mx", s, async () => false)).toBe(false);
    const compare = vi.fn(async () => true);
    expect(await checkWithLock("equipo@x.mx ", s, compare)).toBe(false);
    expect(compare).not.toHaveBeenCalled();
    expect(ttl).toEqual(Array(5).fill(LOCK_SEC));
    expect(await checkWithLock("otra@x.mx", s, async () => true)).toBe(true);
    m.clear();
    expect(await checkWithLock("equipo@x.mx", s, async () => true)).toBe(true);
  });
  it("REQ-11005: acertar borra los fallos; sin KV o con KV caído se puede entrar", async () => {
    const { s } = store();
    for (let i = 0; i < 4; i++) await checkWithLock("a@x.mx", s, async () => false);
    expect(await checkWithLock("a@x.mx", s, async () => true)).toBe(true);
    expect(await checkWithLock("a@x.mx", s, async () => false)).toBe(false);
    expect(await checkWithLock("a@x.mx", s, async () => true)).toBe(true);
    expect(await checkWithLock("a@x.mx", null, async () => true)).toBe(true);
    const caido: LockStore = { get: async () => { throw new Error("x"); }, put: async () => { throw new Error("x"); } };
    expect(await checkWithLock("a@x.mx", caido, async () => true)).toBe(true);
    expect(await checkWithLock("a@x.mx", caido, async () => false)).toBe(false);
  });
  it("REQ-11005: la entrada con contraseña pasa por el bloqueo", () => {
    expect(readFileSync("src/lib/auth.ts", "utf8")).toMatch(/checkWithLock\(email, cacheKvText\(\), \(\) => bcrypt\.compare/);
  });
});

import { describe, it, expect, vi } from "vitest";
import { createFreetourApi } from "../api";
import { kvTokenStore, TOKEN_KEY } from "./token-store";

const config = { baseUrl: "https://ft.example/partnersAPI/v.2.0", email: "a@b.c", password: "p" } as never;
function fetchFake() {
  const calls: string[] = [];
  const f = vi.fn(async (url: string) => {
    calls.push(url);
    if (url.endsWith("/login")) return new Response(JSON.stringify({ data: { token: { accessToken: `tok${calls.length}` } } }), { status: 200 });
    return new Response(JSON.stringify({ data: [] }), { status: 200 });
  });
  return { f, calls };
}
function kv() { const data = new Map<string, string>(); return { data, get: async (k: string) => data.get(k) ?? null, put: async (k: string, v: string) => { data.set(k, v); } }; }

describe("REQ-11047: el token de FREETOUR se reutiliza entre ticks del cron", () => {
  it("REQ-11047: dos clientes (dos ticks) con el mismo almacén hacen un solo /login", async () => {
    const store = kvTokenStore(kv() as never); const { f, calls } = fetchFake(); let t = 1_000_000;
    const now = () => t;
    await createFreetourApi({ config, fetch: f as never, now, tokenStore: store }).get("/tours?page=1");
    t += 60_000;
    await createFreetourApi({ config, fetch: f as never, now, tokenStore: store }).get("/tours?page=2");
    expect(calls.filter((u) => u.endsWith("/login"))).toHaveLength(1);
  });
  it("REQ-11047: a menos de 5 min de vencer se pide uno nuevo", async () => {
    const k = kv(); const store = kvTokenStore(k as never); const { f, calls } = fetchFake(); let t = 0;
    await createFreetourApi({ config, fetch: f as never, now: () => t, tokenStore: store }).get("/x");
    t += 46 * 60_000;
    await createFreetourApi({ config, fetch: f as never, now: () => t, tokenStore: store }).get("/x");
    expect(calls.filter((u) => u.endsWith("/login"))).toHaveLength(2);
    expect(JSON.parse(k.data.get(TOKEN_KEY)!).expiresAt).toBeGreaterThan(t);
  });
  it("REQ-11047: si el almacén falla, el /login normal sigue funcionando", async () => {
    const roto = { get: async () => { throw new Error("kv"); }, put: async () => { throw new Error("kv"); } };
    const { f } = fetchFake();
    await expect(createFreetourApi({ config, fetch: f as never, tokenStore: kvTokenStore(roto as never) }).get("/x")).resolves.toBeTruthy();
  });
});

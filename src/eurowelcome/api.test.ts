import { describe, expect, it, vi } from "vitest";
import { createTravelzeeApi, TRAVELZEE_DEV_BASE, TravelzeeError } from "./api";

describe("cliente de Travelzee", () => {
  it("REQ-11562: hace login una vez y usa el token Bearer, solo en desarrollo", async () => {
    const f = vi.fn(async (url: string) =>
      new Response(JSON.stringify(url.endsWith("/login") ? { status: "successful", data: { token: "tok" } } : { status: "successful", data: [] })),
    );
    const api = createTravelzeeApi({ usuario: "u", password: "p", fetch: f as unknown as typeof fetch });
    await api.actividades();
    await api.cancelar(7);
    const calls = f.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map((c) => c[0])).toEqual([`${TRAVELZEE_DEV_BASE}/login`, `${TRAVELZEE_DEV_BASE}/activities/`, `${TRAVELZEE_DEV_BASE}/mybooking/7`]);
    expect((calls[0][1].headers as Record<string, string>).Authorization).toBe(`Basic ${btoa("u:p")}`);
    expect((calls[2][1].headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(calls[2][1].method).toBe("DELETE");
  });

  it("REQ-11562: login rechazado lanza y no sigue", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ status: "error", message: "Wrong credentials" }), { status: 401 }));
    const api = createTravelzeeApi({ usuario: "u", password: "p", fetch: f as unknown as typeof fetch });
    await expect(api.actividades()).rejects.toBeInstanceOf(TravelzeeError);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

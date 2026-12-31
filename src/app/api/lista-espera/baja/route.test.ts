import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const cancel = vi.fn();
vi.mock("@/waitlist/deps", () => ({ cancelByToken: (t: string) => cancel(t) }));

import { POST } from "./route";

const req = (host: string, token: string) => {
  const f = new FormData(); f.set("token", token);
  return new NextRequest("https://x/api/lista-espera/baja", { method: "POST", headers: { host }, body: f });
};

describe("REQ-11409: baja de la lista de espera", () => {
  const antes = process.env.ADULT_CONTACT_CHECK_ENABLED;
  beforeEach(() => { process.env.ADULT_CONTACT_CHECK_ENABLED = "true"; });
  afterEach(() => { if (antes === undefined) delete process.env.ADULT_CONTACT_CHECK_ENABLED; else process.env.ADULT_CONTACT_CHECK_ENABLED = antes; });

  it("REQ-11409: con la lista apagada no existe (404)", async () => {
    expect((await POST(req("travelpuzzle.com.mx", "a".repeat(43)))).status).toBe(404);
  });
  it("REQ-11409: encendida, un token con forma inválida no toca la base (400)", async () => {
    process.env.ADULT_CONTACT_CHECK_ENABLED = "true,lista-espera";
    expect((await POST(req("travelpuzzle.com.mx", "malo"))).status).toBe(400);
  });
});

const TOKEN = "a".repeat(43);
const post = async () => {
  const res = await POST(new NextRequest("http://localhost:3000/api/lista-espera/baja", { method: "POST", headers: { host: "localhost:3000" }, body: new URLSearchParams({ token: TOKEN }) }));
  return new URL(res.headers.get("location")!).search;
};

describe("REQ-11985: la baja de la lista de espera solo dice «listo» si se guardó", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  beforeEach(() => {
    vi.stubEnv("ADULT_CONTACT_CHECK_ENABLED", "true,lista-espera");
    cancel.mockReset();
  });
  it("REQ-11985: guardada → ?hecho=1", async () => {
    cancel.mockResolvedValue(true);
    expect(await post()).toBe("?hecho=1");
  });
  it("REQ-11985: si la base falla → error, nunca ?hecho=1", async () => {
    cancel.mockRejectedValue(new Error("D1"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await post()).toBe("?baja=1&error=1");
  });
  it("REQ-11985: nada que dar de baja → no afirma que se dio de baja", async () => {
    cancel.mockResolvedValue(false);
    expect(await post()).toBe("?baja=1");
  });
});

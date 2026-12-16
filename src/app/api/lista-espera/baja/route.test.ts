import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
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

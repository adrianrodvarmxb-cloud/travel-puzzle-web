import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

const req = (host: string) => new NextRequest("https://x/api/lista-espera", { method: "POST", headers: { host, "content-type": "application/json" }, body: "{}" });

describe("REQ-11408: ruta de la lista de espera", () => {
  const antes = process.env.ADULT_CONTACT_CHECK_ENABLED;
  beforeEach(() => { process.env.ADULT_CONTACT_CHECK_ENABLED = "true"; });
  afterEach(() => { if (antes === undefined) delete process.env.ADULT_CONTACT_CHECK_ENABLED; else process.env.ADULT_CONTACT_CHECK_ENABLED = antes; });

  it("REQ-11408: con la bandera como hoy no existe (404), ni en preview", async () => {
    expect((await POST(req("travelpuzzle.com.mx"))).status).toBe(404);
    expect((await POST(req("x.adrianrodvarmxb.workers.dev"))).status).toBe(404);
  });
  it("REQ-11408: con «lista-espera-preview» sigue en 404 en producción y en preview valida los datos (400)", async () => {
    process.env.ADULT_CONTACT_CHECK_ENABLED = "true,lista-espera-preview";
    expect((await POST(req("travelpuzzle.com.mx"))).status).toBe(404);
    expect((await POST(req("x.adrianrodvarmxb.workers.dev"))).status).toBe(400);
  });
});

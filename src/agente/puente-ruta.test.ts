// REQ-10864: la ruta del chat puente pide la llave del agente y, mientras PUENTE_PROVEEDOR_ON esté apagada, responde 404.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/agente/puente/route";

const TOKEN = "t".repeat(32);
const req = (auth?: string) => new NextRequest("https://x.test/api/agente/puente?folio=TP-ABC&correo=a@b.co", auth ? { headers: { authorization: auth } } : undefined);

describe("REQ-10864: /api/agente/puente", () => {
  const prev = { ...process.env };
  beforeEach(() => { process.env.AGENTE_API_ENABLED = "true"; process.env.AGENTE_TOKEN = TOKEN; process.env.AGENTE_CLIENTES_ON = "true"; });
  afterEach(() => { process.env = { ...prev }; });
  it("REQ-10864: sin llave, 401", async () => {
    expect((await GET(req())).status).toBe(401);
  });
  it("REQ-10864: con llave y la bandera apagada, 404 (no da ningún contacto)", async () => {
    const r = await GET(req(`Bearer ${TOKEN}`));
    expect(r.status).toBe(404);
    expect(JSON.stringify(await r.json())).not.toMatch(/telefono|correo/);
  });
  it("REQ-10864: el correo (POST) también pide llave y, apagado, responde 404 sin enviar", async () => {
    const post = (auth?: string) => new NextRequest("https://x.test/api/agente/puente", { method: "POST", body: JSON.stringify({ folio: "TP-ABC", texto: "hola" }), headers: auth ? { authorization: auth } : {} });
    expect((await POST(post())).status).toBe(401);
    expect((await POST(post(`Bearer ${TOKEN}`))).status).toBe(404);
  });
});

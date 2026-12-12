import { describe, it, expect, vi } from "vitest";
import { handleRequest } from "./handler.js";
import { sign } from "./signature.js";
import { createDedupe } from "./dedupe.js";

const secret = "s3cr3t";
const now = 1_800_000_000_000;
const signed = (obj) => {
  const body = JSON.stringify(obj);
  return { method: "POST", path: "/freetour", body, headers: { "x-tp-timestamp": String(now), "x-tp-signature": sign(secret, String(now), body) } };
};

function deps(res = { status: 200, json: { data: { refNumber: "R1" }, status: 200 } }) {
  return { secret, now: () => now, freetour: { call: vi.fn(async () => res) }, log: vi.fn(), dedupe: createDedupe({ now: () => now }) };
}

const signedTo = (path, obj) => ({ ...signed(obj), path });

describe("handleRequest /tangol", () => {
  it("REQ-1551: con firma válida llama a Tangol y devuelve su respuesta", async () => {
    const d = { ...deps(), tangol: { call: vi.fn(async () => ({ status: 200, json: { ListDestinations: [] } })) } };
    const out = await handleRequest(signedTo("/tangol", { op: "getDestinations", payload: { countryCode: "AR" } }), d);
    expect(d.tangol.call).toHaveBeenCalledWith("GET", "/Tour/GetTourDestinations", { query: { "params.countryCode": "AR" }, body: undefined });
    expect(out).toEqual({ status: 200, json: { ListDestinations: [] } });
    expect(d.freetour.call).not.toHaveBeenCalled();
  });

  it("REQ-1551: sin firma 401; operación de Freetour en /tangol 400; sin configurar 503", async () => {
    const d = { ...deps(), tangol: { call: vi.fn() } };
    const req = signedTo("/tangol", { op: "getCountries", payload: {} });
    req.headers["x-tp-signature"] = "00";
    expect((await handleRequest(req, d)).status).toBe(401);
    expect((await handleRequest(signedTo("/tangol", { op: "createBooking", payload: {} }), d)).status).toBe(400);
    expect(d.tangol.call).not.toHaveBeenCalled();
    expect((await handleRequest(signedTo("/tangol", { op: "getCountries", payload: {} }), deps())).status).toBe(503);
  });

  it("REQ-1551: si Tangol falla responde 502 sin datos del cliente", async () => {
    const d = { ...deps(), tangol: { call: vi.fn(async () => { throw new Error("ECONNRESET"); }) } };
    const out = await handleRequest(signedTo("/tangol", { op: "getCountries", payload: {} }), d);
    expect(out).toEqual({ status: 502, json: { error: "Tangol no disponible" } });
  });
});

describe("handleRequest", () => {
  it("GET /health responde ok sin firma", async () => {
    expect(await handleRequest({ method: "GET", path: "/health", headers: {}, body: "" }, deps())).toEqual({ status: 200, json: { ok: true } });
  });

  it("REQ-11315: GET /health dice tangolBookingLive solo cuando la pasarela reserva en real", async () => {
    expect((await handleRequest({ method: "GET", path: "/health", headers: {}, body: "" }, { ...deps(), tangolBookingLive: true })).json).toEqual({ ok: true, tangolBookingLive: true });
    expect((await handleRequest({ method: "GET", path: "/health", headers: {}, body: "" }, deps())).json).toEqual({ ok: true });
  });
  it("REQ-11131: GET /health dice la versión publicada cuando la hay (para verificar el deploy por FTP)", async () => {
    const out = await handleRequest({ method: "GET", path: "/health", headers: {}, body: "" }, { ...deps(), version: "abc1234" });
    expect(out).toEqual({ status: 200, json: { ok: true, version: "abc1234" } });
  });

  it("con firma válida, llama a Freetour y devuelve su respuesta", async () => {
    const d = deps();
    const out = await handleRequest(signed({ op: "getBooking", payload: { refNumber: "R1" } }), d);
    expect(d.freetour.call).toHaveBeenCalledWith("GET", "/booking/R1", undefined);
    expect(out).toEqual({ status: 200, json: { status: 200, data: { refNumber: "R1" } } });
  });

  it("sin firma o con firma mala: 401 y no toca Freetour", async () => {
    const d = deps();
    const req = signed({ op: "getBooking", payload: { refNumber: "R1" } });
    req.headers["x-tp-signature"] = "00";
    expect((await handleRequest(req, d)).status).toBe(401);
    expect(d.freetour.call).not.toHaveBeenCalled();
  });

  it("operación no permitida o datos inválidos: 400", async () => {
    const d = deps();
    expect((await handleRequest(signed({ op: "login", payload: {} }), d)).status).toBe(400);
    expect((await handleRequest(signed({ op: "getBooking", payload: {} }), d)).status).toBe(400);
    expect(d.freetour.call).not.toHaveBeenCalled();
  });

  it("si Freetour falla por red: 502 sin detalles internos", async () => {
    const d = deps();
    d.freetour.call.mockRejectedValue(new Error("ECONNRESET 10.0.0.1"));
    const out = await handleRequest(signed({ op: "getBooking", payload: { refNumber: "R1" } }), d);
    expect(out.status).toBe(502);
    expect(JSON.stringify(out.json)).not.toContain("10.0.0.1");
  });

  it("el registro no incluye datos personales del cliente", async () => {
    const d = deps();
    const customer = { email: "ana@example.com", firstName: "Ana", lastName: "Pérez" };
    await handleRequest(signed({ op: "createBooking", payload: { eventId: 1, adults: 1, children: 0, price: 0, customer } }), d);
    expect(JSON.stringify(d.log.mock.calls)).not.toMatch(/ana@example|Pérez/);
  });

  it("ruta desconocida: 404", async () => {
    expect((await handleRequest({ method: "GET", path: "/x", headers: {}, body: "" }, deps())).status).toBe(404);
  });

  it("la misma reserva con el mismo token se manda a Freetour una sola vez", async () => {
    const d = deps();
    const customer = { email: "ana@example.com", firstName: "Ana", lastName: "Pérez" };
    const msg = { op: "createBooking", payload: { eventId: 1, adults: 1, children: 0, price: 0, customer, idempotencyKey: "abcdefghijklmnop1234" } };
    const a = await handleRequest(signed(msg), d);
    const b = await handleRequest(signed(msg), d);
    expect(b).toEqual(a);
    expect(d.freetour.call).toHaveBeenCalledTimes(1);
    expect(d.log).toHaveBeenCalledWith("repetida", expect.objectContaining({ op: "createBooking" }));
  });

  it("guarda el errorMessage de Freetour en el registro, sin correos ni teléfonos", async () => {
    const d = deps({ status: 403, json: { data: { errorCode: 7, errorMessage: "Bookings are not allowed for ana@example.com +525512345678" } } });
    await handleRequest(signed({ op: "getBooking", payload: { refNumber: "R1" } }), d);
    const line = JSON.stringify(d.log.mock.calls);
    expect(line).toContain("Bookings are not allowed");
    expect(line).not.toMatch(/ana@example|5512345678/);
  });
});

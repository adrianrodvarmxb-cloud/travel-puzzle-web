import { describe, it, expect, vi } from "vitest";
import { toTangolRequest, TANGOL_OPERATION_NAMES, TANGOL_BOOKING_OPS } from "./tangol-operations.js";
import { sanitizeBookingResponse, tangolBookingKey, makeBookingRequest } from "./tangol-booking.js";
import { handleRequest } from "./handler.js";
import { sign } from "./signature.js";
import { createDedupe } from "./dedupe.js";

// Ola 8, PR 4a: esquema verificado contra https://tangolapi.tangol.com/swagger/docs/v1 (5-12-2026).
const tour = {
  type: 4, tourId: "1234", tourDate: "2027-01-15", quotationDate: "2026-12-05", tourOption: "Opción mañana", tourOptionCode: "68",
  currency: 1, sgl: 0, dbl: 2, tpl: 0, cpl: 0, child: 1, inf: 0, tourLanguage: 2, pickUpLocation: "Hotel Centro", pickUpTime: "08:30",
};
const traveller = { ageBand: "ADU", firstName: "Ana", lastName: "Prueba", email: "ana@example.com", phone: "+525500000000", nationality: "MX" };
const make = {
  idempotencyKey: "intento-1", bookingReference: "TP-1001", languageCode: "ESP", currency: "USD",
  adu: 2, child: 1, inf: 0, contactPhone: "+525500000000", contactEmail: "ana@example.com", comments: "",
  travellers: [traveller, { ...traveller, firstName: "Luis" }, { ...traveller, firstName: "Sofi", ageBand: "CHD" }],
  tours: [tour],
};

describe("REQ-10558: operaciones de reserva en la pasarela de Tangol", () => {
  it("REQ-10558: la lista cerrada suma makeBooking, cancelBooking y getBookingDetails; autenticar sigue prohibido (REQ-11172 suma la lectura de partidos)", () => {
    expect(TANGOL_OPERATION_NAMES).toEqual(["getCountries", "getDestinations", "getTourList", "getTourDetailsList", "getTourRates", "getAvailableGamesAndTickets", "getEstadios", "getWebPartidosDispo", "makeBooking", "cancelBooking", "getBookingDetails"]);
    expect(TANGOL_BOOKING_OPS).toEqual(["makeBooking", "cancelBooking", "getBookingDetails"]);
    expect(toTangolRequest("authenticate", {}).ok).toBe(false);
  });

  it("REQ-10558: makeBooking arma el cuerpo del swagger (PascalCase, tipos de cada nivel) y fuerza ModoTest sin TANGOL_BOOKING_LIVE", () => {
    const r = toTangolRequest("makeBooking", { ...make, modoTest: false });
    expect(r.ok).toBe(true);
    expect(r.method).toBe("POST");
    expect(r.path).toBe("/Tour/MakeBooking");
    expect(r.body.ModoTest).toBe(true); // sin live, aunque el sitio pida modoTest:false
    expect(r.body).toMatchObject({ BookingReference: "TP-1001", LanguageCode: "ESP", Currency: "USD", Adu: 2, Child: 1, Inf: 0, ContactEmail: "ana@example.com" });
    expect(r.body.listTravellers).toHaveLength(3);
    expect(r.body.listTravellers[2]).toMatchObject({ AgeBand: "CHD", FirstName: "Sofi" });
    const t = r.body.listTourBookingRequest[0];
    expect(t).toMatchObject({ Type: 4, TourId: "1234", TourOptionCode: "68", Currency: 1, Dbl: 2, Child: 1, TourLanguage: 2, PickUpTime: "08:30" });
    expect(typeof t.TourId).toBe("string");
    expect(typeof t.Currency).toBe("number");
    expect(t.PorcDiscount).toBe(0); // sin descuentos, nunca los decide el sitio
    expect(JSON.stringify(r.body)).not.toMatch(/idempotencyKey/);
  });

  it("REQ-10558: con TANGOL_BOOKING_LIVE solo es real si el sitio manda modoTest:false explícito", () => {
    expect(toTangolRequest("makeBooking", { ...make, modoTest: false }, { live: true }).body.ModoTest).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make }, { live: true }).body.ModoTest).toBe(true);
    expect(toTangolRequest("makeBooking", { ...make, modoTest: true }, { live: true }).body.ModoTest).toBe(true);
  });

  it("REQ-10558: rechaza datos inválidos o campos de más (400)", () => {
    expect(toTangolRequest("makeBooking", { ...make, extra: 1 })).toEqual({ ok: false, reason: "campos de más: extra" });
    expect(toTangolRequest("makeBooking", { ...make, tours: [{ ...tour, porcDiscount: 10 }] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make, tours: [{ ...tour, currency: 7 }] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make, tours: [{ ...tour, tourId: "12a" }] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make, tours: [{ ...tour, tourDate: "15/01/2027" }] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make, tours: [] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make, idempotencyKey: "" }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make, adu: -1 }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make, travellers: [{ ...traveller, ssn: "x" }] }).ok).toBe(false);
  });

  it("REQ-10558: cancelBooking manda LanguageCode entero 0–4 y fuerza ModoTest; getBookingDetails es GET sin credenciales", () => {
    const c = toTangolRequest("cancelBooking", { bookingReference: "TP-1001", bookingConfirmation: "CONF-9", languageCode: 0, currency: "USD", comments: "a pedido del cliente" });
    expect(c).toMatchObject({ ok: true, method: "POST", path: "/Tour/CancelBooking" });
    expect(c.body).toEqual({ BookingReference: "TP-1001", BookingConfirmation: "CONF-9", LanguageCode: 0, Currency: "USD", Comments: "a pedido del cliente", ModoTest: true });
    expect(toTangolRequest("cancelBooking", { bookingReference: "TP-1001", bookingConfirmation: "CONF-9", languageCode: "ESP", currency: "USD" }).ok).toBe(false);
    const g = toTangolRequest("getBookingDetails", { bookingReference: "TP-1001", bookingConfirmation: "CONF-9", languageCode: 0 });
    expect(g).toEqual({ ok: true, method: "GET", path: "/Tour/GetBookingDetails", query: { "req.languageCode": 0, "req.bookingReference": "TP-1001", "req.bookingConfirmation": "CONF-9" } });
    expect(toTangolRequest("getBookingDetails", { languageCode: 0 }).ok).toBe(false);
    expect(toTangolRequest("getBookingDetails", { bookingReference: "TP-1001", languageCode: 0, userPwd: "x" }).ok).toBe(false);
  });
});

describe("REQ-10559: la pasarela nunca devuelve neto, comisión ni credenciales", () => {
  it("REQ-10559: quita TotalCommission, TotalNettAmount, Commission, NettRate, NettAmount, PorcCommission, UserEmail y UserPwd en cualquier nivel", () => {
    const raw = {
      RequestStatus: { Status: 0, Error: null }, BookingReference: "TP-1001", BookingConfirmation: "CONF-9", Currency: "USD",
      TotalRackAmount: 222, TotalCommission: 30, TotalNettAmount: 192, ModoTest: true,
      listTourBookingResponse: [{ TourId: 1234, RackRate: 111, RackAmount: 222, Commission: 15, NettRate: 96, NettAmount: 192, PorcCommission: 13.5, UserEmail: "a@b", UserPwd: "x", reqStatus: { Status: 0 } }],
    };
    const out = sanitizeBookingResponse(raw);
    const s = JSON.stringify(out);
    expect(s).not.toMatch(/Commission|Nett|UserPwd|UserEmail/);
    expect(out).toMatchObject({ BookingConfirmation: "CONF-9", TotalRackAmount: 222, listTourBookingResponse: [{ TourId: 1234, RackRate: 111, RackAmount: 222 }] });
  });

  it("REQ-10558: la llave de intento no depende del orden y cambia con la reserva", () => {
    const k1 = tangolBookingKey(make);
    expect(k1).toMatch(/^[0-9a-f]{64}$/);
    expect(tangolBookingKey({ ...make })).toBe(k1);
    expect(tangolBookingKey({ ...make, bookingReference: "TP-1002" })).not.toBe(k1);
    expect(tangolBookingKey({ ...make, idempotencyKey: "" })).toBeNull();
  });
});

describe("REQ-10558: /tangol con reservas en el manejador", () => {
  const secret = "s3cr3t";
  const now = 1_800_000_000_000;
  const req = (obj) => {
    const body = JSON.stringify(obj);
    return { method: "POST", path: "/tangol", body, headers: { "x-tp-timestamp": String(now), "x-tp-signature": sign(secret, String(now), body) } };
  };
  const tangolRes = { status: 200, json: { RequestStatus: { Status: 0 }, BookingReference: "TP-1001", BookingConfirmation: "CONF-9", TotalRackAmount: 222, TotalNettAmount: 192, TotalCommission: 30 } };

  it("REQ-10558: makeBooking se deduplica 24 h por llave de intento, el registro no lleva datos personales y la respuesta sale sin neto", async () => {
    const log = vi.fn();
    const d = { secret, now: () => now, freetour: { call: vi.fn() }, tangol: { call: vi.fn(async () => tangolRes) }, log, dedupe: createDedupe({ now: () => now }) };
    const a = await handleRequest(req({ op: "makeBooking", payload: make }), d);
    const b = await handleRequest(req({ op: "makeBooking", payload: make }), d);
    expect(d.tangol.call).toHaveBeenCalledTimes(1);
    expect(a.status).toBe(200);
    expect(b.json).toEqual(a.json);
    expect(JSON.stringify(a.json)).not.toMatch(/Nett|Commission/);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toMatch(/ana@example|Ana|\+5255/);
    expect(logged).toMatch(/repetida/);
  });

  it("REQ-10558: TANGOL_BOOKING_LIVE llega por dependencia; sin ella ModoTest=true", async () => {
    const d = { secret, now: () => now, freetour: { call: vi.fn() }, tangol: { call: vi.fn(async () => tangolRes) }, log: vi.fn(), dedupe: createDedupe({ now: () => now }) };
    await handleRequest(req({ op: "makeBooking", payload: { ...make, modoTest: false } }), d);
    expect(d.tangol.call.mock.calls[0][2].body.ModoTest).toBe(true);
    const live = { ...d, tangol: { call: vi.fn(async () => tangolRes) }, tangolBookingLive: true, dedupe: createDedupe({ now: () => now }) };
    await handleRequest(req({ op: "makeBooking", payload: { ...make, modoTest: false, idempotencyKey: "otro" } }), live);
    expect(live.tangol.call.mock.calls[0][2].body.ModoTest).toBe(false);
  });

  it("REQ-10558: datos inválidos 400 sin llamar a Tangol", async () => {
    const d = { secret, now: () => now, freetour: { call: vi.fn() }, tangol: { call: vi.fn() }, log: vi.fn(), dedupe: createDedupe({ now: () => now }) };
    expect((await handleRequest(req({ op: "makeBooking", payload: { ...make, extra: 1 } }), d)).status).toBe(400);
    expect(d.tangol.call).not.toHaveBeenCalled();
  });
});

describe("REQ-11235: campos del ejemplo de MakeBooking de Tangol (11-12-2026)", () => {
  it("REQ-11235: acepta fechas con fracción y zona horaria, y pasa ResellerId, SupplierId y Timestamp", () => {
    const t = { ...tour, tourId: "275083", tourOption: "", tourOptionCode: "", sgl: 1, dbl: 0, child: 0, tourDate: "2026-12-13T09:00:00-03:00", quotationDate: "2026-12-11T10:11:26.4401561-03:00", pickUpLocation: "TravelerHotel", pickUpTime: "", resellerId: "XXXXX", supplierId: "0", timestamp: "2026-12-11T10:11:26.4401592-03:00" };
    const r = toTangolRequest("makeBooking", { ...make, adu: 1, child: 0, travellers: [traveller], tours: [t] });
    expect(r.ok).toBe(true);
    expect(r.body.listTourBookingRequest[0]).toMatchObject({ TourId: "275083", TourDate: "2026-12-13T09:00:00-03:00", QuotationDate: "2026-12-11T10:11:26.4401561-03:00", ResellerId: "XXXXX", SupplierId: "0", Timestamp: "2026-12-11T10:11:26.4401592-03:00", TourOption: "", TourOptionCode: "" });
  });
  it("REQ-11235: sin esos campos la carga no los lleva (igual que antes) y una fecha mal escrita se rechaza", () => {
    const r = toTangolRequest("makeBooking", make);
    expect(r.ok).toBe(true);
    expect(r.body.listTourBookingRequest[0]).not.toHaveProperty("ResellerId");
    expect(r.body.listTourBookingRequest[0]).not.toHaveProperty("Timestamp");
    expect(toTangolRequest("makeBooking", { ...make, tours: [{ ...tour, quotationDate: "11/12/2026" }] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...make, tours: [{ ...tour, timestamp: "ayer" }] }).ok).toBe(false);
  });
});

// REQ-11292: ResellerId = código de cliente de Tangol (lo pone la pasarela; nunca viaja desde el sitio ni vuelve en la respuesta).
describe("REQ-11292: ResellerId de la cuenta desde la pasarela", () => {
  const base = {
    idempotencyKey: "k1", bookingReference: "TP-1", languageCode: "ENG", currency: "USD", adu: 1, contactEmail: "r@travelpuzzle.com.mx",
    travellers: [{ ageBand: "ADU", firstName: "A", lastName: "B" }],
    tours: [{ type: 4, tourId: "275083", tourDate: "2026-12-14T09:00:00-03:00", currency: 1, sgl: 1, resellerId: "CUENTA" }],
  };
  it("REQ-11292: «CUENTA» se cambia por el ResellerId de la pasarela", () => {
    const r = makeBookingRequest(base, { resellerId: "99999" });
    expect(r.ok).toBe(true);
    expect(r.body.listTourBookingRequest[0].ResellerId).toBe("99999");
  });
  it("REQ-11292: «CUENTA» sin ResellerId configurado se rechaza", () => {
    expect(makeBookingRequest(base, {}).ok).toBe(false);
  });
  it("REQ-11292: otro valor se manda tal cual", () => {
    const r = makeBookingRequest({ ...base, tours: [{ ...base.tours[0], resellerId: "TP" }] }, { resellerId: "99999" });
    expect(r.body.listTourBookingRequest[0].ResellerId).toBe("TP");
  });
  it("REQ-11292: la respuesta no devuelve ResellerId", () => {
    expect(sanitizeBookingResponse({ ResellerId: "99999", listTourBookingResponse: [{ ResellerId: "99999", TourId: 1 }] })).toEqual({ listTourBookingResponse: [{ TourId: 1 }] });
  });
});

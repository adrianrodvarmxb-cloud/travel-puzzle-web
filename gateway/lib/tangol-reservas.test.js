import { describe, it, expect, vi } from "vitest";
import { toTangolRequest, TANGOL_OPERATION_NAMES, scrubBookingResponse, tangolBookingKey } from "./tangol-operations.js";
import { handleRequest } from "./handler.js";
import { sign } from "./signature.js";
import { createDedupe } from "./dedupe.js";

const traveller = { ageBand: 0, firstName: "Ana", lastName: "Pérez" };
const tour = { type: 2, tourId: "1234", tourDate: "2027-01-15T00:00:00", tourOption: "AM", tourOptionCode: "AM-01", currency: 1, adults: 2, children: 0, infants: 0 };
const base = {
  bookingReference: "TP-ABC123",
  languageCode: "0",
  currency: "USD",
  adults: 2,
  children: 0,
  infants: 0,
  contactEmail: "ana@example.com",
  contactPhone: "+52 55 1234 5678",
  comments: "",
  travellers: [traveller, { ageBand: 0, firstName: "Luis", lastName: "Pérez" }],
  tours: [tour],
  idempotencyKey: "intento-1",
};

describe("toTangolRequest · reservas (REQ-10558)", () => {
  it("REQ-10558: la lista de operaciones incluye makeBooking, cancelBooking y getBookingDetails", () => {
    expect(TANGOL_OPERATION_NAMES).toEqual(["getCountries", "getDestinations", "getTourList", "getTourDetailsList", "getTourRates", "makeBooking", "cancelBooking", "getBookingDetails"]);
  });

  it("REQ-10558: makeBooking arma el cuerpo de Tangol con ModoTest=true por defecto y los viajeros/tours en su forma", () => {
    const r = toTangolRequest("makeBooking", base);
    expect(r.ok).toBe(true);
    expect(r.method).toBe("POST");
    expect(r.path).toBe("/Tour/MakeBooking");
    expect(r.body.ModoTest).toBe(true);
    expect(r.body).toMatchObject({ BookingReference: "TP-ABC123", LanguageCode: "0", Currency: "USD", Adu: 2, Child: 0, Inf: 0, ContactEmail: "ana@example.com", ContactPhone: "+52 55 1234 5678", Comments: "" });
    expect(r.body.listTravellers).toEqual([
      { AgeBand: 0, FirstName: "Ana", LastName: "Pérez" },
      { AgeBand: 0, FirstName: "Luis", LastName: "Pérez" },
    ]);
    expect(r.body.listTourBookingRequest).toEqual([
      { Type: 2, TourId: "1234", TourDate: "2027-01-15T00:00:00", TourOption: "AM", TourOptionCode: "AM-01", Currency: 1, Sgl: 2, Child: 0, Inf: 0, ExternalReference: "TP-ABC123" },
    ]);
    expect(Object.keys(r.body)).not.toContain("idempotencyKey");
  });

  it("REQ-10558: solo con TANGOL_BOOKING_LIVE=\"true\" ModoTest va en false; el cuerpo que trae ModoTest se rechaza", () => {
    expect(toTangolRequest("makeBooking", base, { bookingLive: true }).body.ModoTest).toBe(false);
    expect(toTangolRequest("makeBooking", base, { bookingLive: false }).body.ModoTest).toBe(true);
    expect(toTangolRequest("makeBooking", { ...base, ModoTest: false })).toEqual({ ok: false, reason: "campos de más: ModoTest" });
    expect(toTangolRequest("makeBooking", { ...base, modoTest: false })).toEqual({ ok: false, reason: "campos de más: modoTest" });
  });

  it("REQ-10558: makeBooking lleva hotel, fecha de nacimiento y datos opcionales del viajero solo si vienen", () => {
    const r = toTangolRequest("makeBooking", { ...base, travellers: [{ ...traveller, hotel: "Hotel Sol", birthDate: "2018-05-02T00:00:00", email: "ana@example.com", phone: "+54 11 5555" }, base.travellers[1]], tours: [{ ...tour, pickUpLocation: "Hotel Sol", pickUpTime: "08:00", quotationDate: "2026-12-05T15:00:00" }] });
    expect(r.ok).toBe(true);
    expect(r.body.listTravellers[0]).toEqual({ AgeBand: 0, FirstName: "Ana", LastName: "Pérez", Hotel: "Hotel Sol", BirthDate: "2018-05-02T00:00:00", Email: "ana@example.com", Phone: "+54 11 5555" });
    expect(r.body.listTourBookingRequest[0]).toMatchObject({ PickUpLocation: "Hotel Sol", PickUpTime: "08:00", QuotationDate: "2026-12-05T15:00:00" });
  });

  it("REQ-10558: makeBooking rechaza datos inválidos con 400 (sin referencia, viajeros que no cuadran, moneda o tour mal)", () => {
    expect(toTangolRequest("makeBooking", { ...base, bookingReference: "" }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...base, travellers: [traveller] })).toEqual({ ok: false, reason: "viajeros no cuadran con las personas" });
    expect(toTangolRequest("makeBooking", { ...base, tours: [] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...base, tours: [{ ...tour, currency: 9 }] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...base, tours: [{ ...tour, tourDate: "15/01/2027" }] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...base, contactEmail: "no-es-correo" }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...base, travellers: [{ ...traveller, ageBand: 7 }, base.travellers[1]] }).ok).toBe(false);
    expect(toTangolRequest("makeBooking", { ...base, extra: 1 })).toEqual({ ok: false, reason: "campos de más: extra" });
    expect(toTangolRequest("makeBooking", { ...base, travellers: [{ ...traveller, docNumber: "X" }, base.travellers[1]] })).toEqual({ ok: false, reason: "campos de más: docNumber" });
  });

  it("REQ-10558: cancelBooking arma el cuerpo con LanguageCode entero y ModoTest", () => {
    const r = toTangolRequest("cancelBooking", { bookingReference: "TP-ABC123", bookingConfirmation: "TG-999", languageCode: 0, currency: "USD", comments: "cliente cancela" });
    expect(r).toEqual({ ok: true, method: "POST", path: "/Tour/CancelBooking", body: { BookingReference: "TP-ABC123", BookingConfirmation: "TG-999", LanguageCode: 0, Currency: "USD", Comments: "cliente cancela", ModoTest: true } });
    expect(toTangolRequest("cancelBooking", { bookingReference: "TP-ABC123", bookingConfirmation: "", languageCode: 0, currency: "USD" }).ok).toBe(false);
    expect(toTangolRequest("cancelBooking", { bookingReference: "TP-ABC123", bookingConfirmation: "TG-999", languageCode: 5, currency: "USD" }).ok).toBe(false);
  });

  it("REQ-10558: getBookingDetails es GET con los parámetros req.*", () => {
    expect(toTangolRequest("getBookingDetails", { bookingReference: "TP-ABC123", bookingConfirmation: "TG-999", languageCode: 0 })).toEqual({
      ok: true,
      method: "GET",
      path: "/Tour/GetBookingDetails",
      query: { "req.bookingReference": "TP-ABC123", "req.bookingConfirmation": "TG-999", "req.languageCode": 0 },
    });
    expect(toTangolRequest("getBookingDetails", { bookingReference: "TP-ABC123" })).toEqual({ ok: true, method: "GET", path: "/Tour/GetBookingDetails", query: { "req.bookingReference": "TP-ABC123" } });
    expect(toTangolRequest("getBookingDetails", {}).ok).toBe(false);
  });
});

describe("scrubBookingResponse (REQ-10559)", () => {
  it("REQ-10559: quita comisión, neto y credenciales de la respuesta de Tangol en todos los niveles", () => {
    const body = {
      RequestStatus: { Status: 0, Error: null },
      BookingReference: "TP-ABC123",
      BookingConfirmation: "TG-999",
      TotalRackAmount: 100,
      TotalCommission: 20,
      TotalNettAmount: 80,
      listTourBookingResponse: [{ TourId: "1234", RackRate: 50, NettRate: 40, Commission: 10, PorcCommission: 20, RackAmount: 100, NettAmount: 80, UserEmail: "x@y", UserPwd: "s" }],
      ModoTest: true,
    };
    expect(scrubBookingResponse(body)).toEqual({
      RequestStatus: { Status: 0, Error: null },
      BookingReference: "TP-ABC123",
      BookingConfirmation: "TG-999",
      TotalRackAmount: 100,
      listTourBookingResponse: [{ TourId: "1234", RackRate: 50, RackAmount: 100 }],
      ModoTest: true,
    });
    expect(scrubBookingResponse(null)).toBeNull();
    expect(scrubBookingResponse("texto")).toBe("texto");
  });
});

describe("tangolBookingKey (REQ-10558)", () => {
  it("REQ-10558: la llave del intento sale del idempotencyKey + referencia + tours y personas; sin idempotencyKey es null", () => {
    expect(tangolBookingKey(base)).toBe(tangolBookingKey({ ...base, contactEmail: "otra@example.com" }));
    expect(tangolBookingKey(base)).not.toBe(tangolBookingKey({ ...base, adults: 3 }));
    expect(tangolBookingKey(base)).not.toBe(tangolBookingKey({ ...base, bookingReference: "TP-OTRA" }));
    expect(tangolBookingKey({ ...base, idempotencyKey: undefined })).toBeNull();
  });
});

describe("handleRequest /tangol · reservas (REQ-10558)", () => {
  const secret = "s3cr3t";
  const now = 1_700_000_000_000;
  const okRes = { status: 200, json: { RequestStatus: { Status: 0 }, BookingConfirmation: "TG-1", TotalNettAmount: 80, TotalCommission: 20 } };
  function deps(res = okRes) {
    return { secret, now: () => now, freetour: { call: vi.fn() }, tangol: { call: vi.fn(async () => res) }, log: vi.fn(), dedupe: createDedupe({ now: () => now }) };
  }
  async function post(op, payload, d) {
    const body = JSON.stringify({ op, payload });
    const headers = { "x-tp-timestamp": String(now), "x-tp-signature": await sign(secret, String(now), body) };
    return handleRequest({ method: "POST", path: "/tangol", headers, body }, d);
  }

  it("REQ-10558: makeBooking va a Tangol con ModoTest=true (sin TANGOL_BOOKING_LIVE) y la respuesta vuelve sin neto ni comisión", async () => {
    const d = deps();
    const res = await post("makeBooking", base, d);
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ RequestStatus: { Status: 0 }, BookingConfirmation: "TG-1" });
    const [method, path, opts] = d.tangol.call.mock.calls[0];
    expect([method, path]).toEqual(["POST", "/Tour/MakeBooking"]);
    expect(opts.body.ModoTest).toBe(true);
    expect(d.log).toHaveBeenCalledWith("tangol", { op: "makeBooking", http: 200, modoTest: true, status: 0 });
    const logged = JSON.stringify(d.log.mock.calls);
    expect(logged).not.toContain("ana@example.com");
    expect(logged).not.toContain("Pérez");
  });

  it("REQ-10558: con bookingLive la pasarela manda ModoTest=false", async () => {
    const d = { ...deps(), bookingLive: true };
    await post("makeBooking", base, d);
    expect(d.tangol.call.mock.calls[0][2].body.ModoTest).toBe(false);
  });

  it("REQ-10558: el mismo intento de makeBooking en 24 h se manda una sola vez y los repetidos reciben la primera respuesta", async () => {
    const d = deps();
    const a = await post("makeBooking", base, d);
    const b = await post("makeBooking", base, d);
    expect(d.tangol.call).toHaveBeenCalledTimes(1);
    expect(b.json).toEqual(a.json);
    expect(d.log).toHaveBeenCalledWith("repetida", { op: "makeBooking", http: 200 });
  });

  it("REQ-10558: un makeBooking con error de Tangol (Status 1) no se recuerda y se puede reintentar", async () => {
    const d = deps({ status: 200, json: { RequestStatus: { Status: 1, Error: { ErrorCode: "E1", ErrorMessage: "sin cupo" } } } });
    await post("makeBooking", base, d);
    await post("makeBooking", base, d);
    expect(d.tangol.call).toHaveBeenCalledTimes(2);
  });

  it("REQ-10558: datos inválidos o campos de más responden 400 sin llamar a Tangol", async () => {
    const d = deps();
    expect((await post("makeBooking", { ...base, extra: 1 }, d)).status).toBe(400);
    expect((await post("makeBooking", { ...base, travellers: [] }, d)).status).toBe(400);
    expect(d.tangol.call).not.toHaveBeenCalled();
  });
});

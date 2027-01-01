import { startBookingXml } from "./xml";
import { describe, it, expect, vi } from "vitest";
import { availabilityPath, cancelarPrueba, cancelarReservaPrueba, clientesDePrueba, tarifasDePrueba, cancelOutcome, commitOutcome, parseAvailability, pickComponent, startOutcome } from "./booking-flow";
import { parseTourcmsXml } from "./xml";

const AVAIL = `<response><error>OK</error><available_components>
<component><component_key>K1</component_key><start_date>2027-05-01</start_date><start_time>08:00</start_time><total_price>198.00</total_price><sale_currency>EUR</sale_currency>
<pickup_points><pickup><pickup_key>P1</pickup_key><pickup_name>Hotel</pickup_name></pickup></pickup_points></component>
<component><component_key>K2</component_key><start_date>2027-05-01</start_date><start_time>13:00</start_time><total_price>198.00</total_price><sale_currency>EUR</sale_currency></component>
<component><component_key></component_key><total_price>x</total_price></component>
</available_components></response>`;

describe("flujo de reserva TourCMS", () => {
  it("REQ-11174: arma la consulta de disponibilidad con fecha y tarifas", () => {
    expect(availabilityPath({ tourId: 107, date: "2027-05-01", rates: { r1: 2, r2: 0 } })).toBe(
      "/c/tour/datesprices/checkavail.xml?id=107&date=2027-05-01&r1=2",
    );
    expect(() => availabilityPath({ tourId: 107, date: "1/5/2027", rates: { r1: 1 } })).toThrow();
    expect(() => availabilityPath({ tourId: 107, date: "2027-05-01", rates: {} })).toThrow();
  });

  it("REQ-11174: lee los componentes, descarta registros malos y elige por hora", () => {
    const comps = parseAvailability(parseTourcmsXml(AVAIL));
    expect(comps.map((c) => c.componentKey)).toEqual(["K1", "K2"]);
    expect(comps[0].pickups).toEqual([{ key: "P1", name: "Hotel" }]);
    expect(pickComponent(comps, "13:00")?.componentKey).toBe("K2");
    expect(pickComponent(comps)).toBeNull(); // con varias salidas no se adivina
    expect(pickComponent([comps[0]])?.componentKey).toBe("K1");
  });

  it("REQ-11174: Start devuelve la reserva temporal o no disponible", () => {
    const held = startOutcome(parseTourcmsXml(`<response><error>OK</error><booking><booking_id>9</booking_id><hold_time_seconds>900</hold_time_seconds><sales_revenue>198</sales_revenue><sale_currency>EUR</sale_currency><commission>25.74</commission><unavailable_component_count>0</unavailable_component_count></booking></response>`));
    expect(held).toEqual({ kind: "held", bookingId: "9", holdSeconds: 900, total: 198, currency: "EUR", commission: 25.74 });
    expect(startOutcome(parseTourcmsXml(`<response><error>OK</error><booking><booking_id>9</booking_id><unavailable_component_count>1</unavailable_component_count></booking></response>`))).toEqual({ kind: "unavailable" });
    expect(startOutcome(parseTourcmsXml(`<response><error>INVALID_COMPONENT_KEY</error></response>`))).toEqual({ kind: "error", error: "INVALID_COMPONENT_KEY" });
  });

  it("REQ-11174: Commit solo es confirmada con estado 2", () => {
    expect(commitOutcome(parseTourcmsXml(`<response><error>OK</error><booking><booking_id>9</booking_id><status>2</status><voucher_url>https://v</voucher_url></booking></response>`))).toMatchObject({ kind: "confirmed", bookingId: "9", voucherUrl: "https://v" });
    expect(commitOutcome(parseTourcmsXml(`<response><error>OK</error><booking><booking_id>9</booking_id><status>1</status></booking></response>`)).kind).toBe("provisional");
    expect(commitOutcome(parseTourcmsXml(`<response><error>SUPPLIER_SUBSYSTEM_ERROR</error><supplier_subsystem_message>Sin cupo</supplier_subsystem_message></response>`))).toEqual({ kind: "error", error: "SUPPLIER_SUBSYSTEM_ERROR: Sin cupo" });
  });

  it("REQ-11174: la cancelación acepta OK y PREVIOUSLY CANCELLED", () => {
    expect(cancelOutcome(parseTourcmsXml(`<response><error>OK</error></response>`))).toEqual({ kind: "cancelled", already: false });
    expect(cancelOutcome(parseTourcmsXml(`<response><error>PREVIOUSLY CANCELLED</error></response>`))).toEqual({ kind: "cancelled", already: true });
    expect(cancelOutcome(parseTourcmsXml(`<response><error>CANCELLATION DATE EXCEEDED</error></response>`)).kind).toBe("error");
  });
});

describe("prueba en el canal 3930", () => {
  it("REQ-12435: se cancela por omisión; solo una confirmada se puede dejar", () => {
    expect(cancelarPrueba("confirmed", false)).toBe(true);
    expect(cancelarPrueba("confirmed", true)).toBe(false);
    expect(cancelarPrueba("provisional", true)).toBe(true);
  });
});

describe("cancelar una reserva de prueba ya confirmada", () => {
  const cancel = () => vi.fn(async () => ({ kind: "cancelled" as const, already: false }));
  it("REQ-12471: en el canal 3930 solo llama cancelBooking con esa referencia", async () => {
    const cancelBooking = cancel();
    await expect(cancelarReservaPrueba({ cancelBooking }, 3930, " 77204 ")).resolves.toEqual({ kind: "cancelled", already: false });
    expect(cancelBooking).toHaveBeenCalledTimes(1);
    expect(cancelBooking).toHaveBeenCalledWith("77204", expect.any(String));
  });
  it("REQ-12471: otro canal o una referencia inválida no cancela nada", async () => {
    const cancelBooking = cancel();
    await expect(cancelarReservaPrueba({ cancelBooking }, 1234, "77204")).rejects.toThrow("3930");
    await expect(cancelarReservaPrueba({ cancelBooking }, 3930, "77204;x")).rejects.toThrow("inválida");
    expect(cancelBooking).not.toHaveBeenCalled();
  });
});

describe("datos de la reserva de prueba que pide Palisis", () => {
  it("REQ-12492: varias tarifas en una reserva; sin texto, la tarifa y personas por omisión", () => {
    expect(tarifasDePrueba("r1:1, r2:1", { rate: "r1", pax: 2 })).toEqual({ r1: 1, r2: 1 });
    expect(tarifasDePrueba("", { rate: "r1", pax: 2 })).toEqual({ r1: 2 });
    for (const malo of ["r1", "r1:0", "r1:x", "r 1:1", "r1:1,r1:1"]) expect(() => tarifasDePrueba(malo, { rate: "r1", pax: 2 })).toThrow("Tarifa");
  });
  it("REQ-12492: un nombre de persona distinto por pasajero y celular y correo solo en el titular", () => {
    const c = clientesDePrueba(["a", "c", "s"]);
    expect(new Set(c.map((x) => `${x.firstname} ${x.surname}`)).size).toBe(3);
    expect(c.map((x) => `${x.firstname} ${x.surname}`).join()).not.toMatch(/Prueba|Travel Puzzle/);
    expect(c.map((x) => Boolean(x.telMobile))).toEqual([true, false, false]);
    expect(c.map((x) => Boolean(x.email))).toEqual([true, false, false]);
    expect(() => clientesDePrueba(Array.from({ length: 9 }, () => "a"))).toThrow();
  });
  it("REQ-12492: fecha de nacimiento según la tarifa, nacionalidad y pasaporte, y van en el XML", () => {
    const c = clientesDePrueba(["a", "c", "s"]);
    expect(c.map((x) => x.dob?.slice(0, 4))).toEqual(["1988", "2019", "1955"]);
    const xml = startBookingXml({ totalCustomers: 3, components: [{ componentKey: "k" }], customers: c });
    expect(xml).toContain("<dob>2019-05-14</dob><nationality>MX</nationality><pass_num>TEST00002</pass_num>");
  });
  it("REQ-12492: el error al apartar dice el mensaje del sistema del operador", () => {
    expect(startOutcome(parseTourcmsXml(`<response><error>SUPPLIER_SUBSYSTEM_ERROR</error><supplier_subsystem_message>Email required</supplier_subsystem_message></response>`)))
      .toEqual({ kind: "error", error: "SUPPLIER_SUBSYSTEM_ERROR: Email required" });
  });
});

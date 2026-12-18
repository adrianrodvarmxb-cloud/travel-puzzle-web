import { describe, it, expect } from "vitest";
import { asArray, cancelBookingXml, commitBookingXml, escapeXml, parseTourcmsXml, startBookingXml } from "./xml";

describe("XML de TourCMS", () => {
  it("REQ-11174: Start new booking de agente sin booking_key, con pickup_key y datos escapados", () => {
    const xml = startBookingXml({
      totalCustomers: 2,
      agentRef: "TP-1",
      components: [{ componentKey: "KEY-1", pickupKey: "PK-1" }],
      customers: [{ firstname: "Ana & Luis", surname: "<Pérez>", email: "a@b.mx" }],
    });
    expect(xml).not.toContain("booking_key");
    expect(xml).toContain("<total_customers>2</total_customers>");
    expect(xml).toContain("<pickup_key>PK-1</pickup_key>");
    // Show Tour del canal 3930 pide tel_mobile del titular (required_fields, leadpax)
    expect(startBookingXml({ totalCustomers: 1, components: [{ componentKey: "k" }], customers: [{ firstname: "A", surname: "B", telMobile: "+52 1" }] })).toContain("<tel_mobile>+52 1</tel_mobile>");
    expect(xml).toContain("<firstname>Ana &amp; Luis</firstname>");
    expect(xml).toContain("<surname>&lt;Pérez&gt;</surname>");
  });

  it("REQ-11174: rechaza una reserva sin componentes o sin personas", () => {
    expect(() => startBookingXml({ totalCustomers: 1, components: [], customers: [] })).toThrow();
    expect(() => startBookingXml({ totalCustomers: 0, components: [{ componentKey: "k" }], customers: [] })).toThrow();
  });

  it("REQ-11174: commit y cancelación llevan el booking_id; la cancelación va como agente (23)", () => {
    expect(commitBookingXml("55")).toContain("<booking_id>55</booking_id>");
    const c = cancelBookingXml("55", "Cliente canceló");
    expect(c).toContain("<cancel_reason>23</cancel_reason>");
    expect(c).toContain("<note>Cliente canceló</note>");
    expect(() => commitBookingXml("")).toThrow();
  });

  it("REQ-11174: lee el nodo response y normaliza listas", () => {
    const r = parseTourcmsXml("<?xml version='1.0'?><response><error>OK</error><channel_id>3930</channel_id></response>");
    expect(r.error).toBe("OK");
    expect(r.channel_id).toBe("3930");
    expect(() => parseTourcmsXml("<otro/>")).toThrow();
    expect(asArray(undefined)).toEqual([]);
    expect(asArray({ a: 1 })).toEqual([{ a: 1 }]);
    expect(escapeXml(`"'`)).toBe("&quot;&apos;");
  });
});

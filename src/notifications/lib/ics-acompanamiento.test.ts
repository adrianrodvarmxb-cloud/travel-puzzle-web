import { describe, it, expect } from "vitest";
import { buildIcs } from "./ics";

const e = { method: "REQUEST" as const, refNumber: "SOL-1", startUtc: "2026-12-20 11:00:00", durationMinutes: 120, title: "T", description: "D", organizerEmail: "o@x.mx", attendeeEmail: "a@x.mx", attendeeName: "A", now: 0 };
describe("REQ-11358: buildIcs reutilizado para reservas con API", () => {
  it("REQ-11358: UTC igual que antes; hora flotante sin Z; día completo con VALUE=DATE", () => {
    expect(buildIcs(e)).toContain("DTSTART:20261220T110000Z");
    expect(buildIcs({ ...e, startUtc: "", startLocal: "2026-12-20 08:00:00" })).toContain("DTSTART:20261220T080000\r\nDTEND:20261220T100000\r\n");
    const d = buildIcs({ ...e, allDay: "2026-12-20" })!;
    expect(d).toContain("DTSTART;VALUE=DATE:20261220");
    expect(d).not.toContain("VALARM");
  });
});

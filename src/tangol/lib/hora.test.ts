import { describe, expect, it } from "vitest";
import { milaContexto } from "@/booking/lib/mila-chat";
import { tourOptionRecord } from "@/ficha/lib/option-records";
import { departureTimes } from "@/tours/lib/practical-info";
import { horaSalida } from "./hora";

describe("REQ-12392: «00:00» de Tangol es «sin horario fijo», no una salida a medianoche", () => {
  it("REQ-12392: 00:00 y lo vacío no son hora; las demás se conservan", () => {
    expect(["00:00", "00:00:00", "0:00", "", null, undefined].map(horaSalida)).toEqual([null, null, null, null, null, null]);
    expect(["12:00", "00:30", " 09:15 "].map(horaSalida)).toEqual(["12:00", "00:30", "09:15"]);
  });
  it("REQ-12392: no sale en la ficha, en «Hora de salida» ni en lo que lee Mila", () => {
    expect(tourOptionRecord({ code: "58919", startTime: "00:00" })?.startTime).toBeNull();
    expect(tourOptionRecord({ code: "38", startTime: "12:00" })?.startTime).toBe("12:00");
    expect(departureTimes({ options: [{ startTime: "00:00" }, { startTime: "08:00" }] })).toEqual(["08:00"]);
    const c = { slug: "traslado", paso: "people" as const, fecha: "2026-12-30", total: null, personas: null };
    expect(milaContexto({ ...c, opcion: { name: "Traslado", startTime: "00:00", hoursCancelation: null } })).not.toContain("00:00");
    expect(milaContexto({ ...c, opcion: { name: "Traslado", startTime: "12:00", hoursCancelation: null } })).toContain("salida 12:00");
  });
});

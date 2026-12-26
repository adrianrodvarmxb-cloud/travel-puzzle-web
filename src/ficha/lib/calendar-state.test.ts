import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { calendarState } from "./calendar-state";

describe("Estado del calendario de un free tour", () => {
  it("REQ-11927: si falla la consulta es «error», no «sin disponibilidad»", () => {
    expect(calendarState({ isLoading: false, error: Object.assign(new Error("x"), { status: 502 }), count: 0 })).toBe("error");
    expect(calendarState({ isLoading: false, error: new Error("TimeoutError"), count: 0 })).toBe("error");
  });
  it("REQ-11927: sin fechas o con 404 sigue siendo «sin disponibilidad»", () => {
    expect(calendarState({ isLoading: false, error: null, count: 0 })).toBe("empty");
    expect(calendarState({ isLoading: false, error: { status: 404 }, count: 0 })).toBe("empty");
    expect(calendarState({ isLoading: true, error: null, count: 0 })).toBe("loading");
    expect(calendarState({ isLoading: false, error: new Error("x"), count: 2 })).toBe("events");
  });
  it("REQ-11927: las dos fichas usan el estado y ofrecen reintentar", () => {
    for (const f of ["src/components/ficha/panel/FreetourCalendar.tsx", "src/components/tours/one/TourDetailClient.tsx"]) expect(readFileSync(f, "utf8")).toContain("refetch");
    expect(readFileSync("src/components/tours/one/TourSidebar.tsx", "utf8")).toContain("<CalendarError");
  });
});

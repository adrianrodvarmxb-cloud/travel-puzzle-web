import { describe, it, expect } from "vitest";
import { calendarioDeViaje } from "./calendario";

const base = { ref: "SOL-20261212-106D", titulo: "City tour", fecha: "2026-12-20", hora: "08:00", duracionMin: 180, zona: "America/Argentina/Buenos_Aires", lugar: "Florida 165", descripcion: "Travel Puzzle · SOL-20261212-106D", organizador: "reservas@travelpuzzle.com.mx", email: "ana@example.com", nombre: "Ana Prueba", now: Date.UTC(2026, 11, 12) };
const ics = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));

describe("REQ-11358: «Agregar a mi calendario» y .ics con buildIcs", () => {
  it("REQ-11358: con zona, el .ics va en UTC (08:00 BA = 11:00 UTC) y los enlaces de Google/Outlook existen", () => {
    const c = calendarioDeViaje(base);
    const s = ics(c.adjunto!.content);
    expect(c.adjunto!.filename).toBe("invitacion.ics");
    expect(s).toContain("DTSTART:20261220T110000Z");
    expect(s).toContain("DTEND:20261220T140000Z");
    expect(s).toContain("UID:SOL-20261212-106D@travelpuzzle.com.mx");
    expect(c.enlaces!.google).toMatch(/^https:\/\/calendar\.google\.com\//);
    expect(c.enlaces!.outlook).toMatch(/^https:\/\/outlook\.live\.com\//);
  });
  it("REQ-11358: sin zona, hora flotante (sin Z); sin hora, día completo y sin alarma", () => {
    expect(ics(calendarioDeViaje({ ...base, zona: null }).adjunto!.content)).toContain("DTSTART:20261220T080000\r\n");
    const dia = calendarioDeViaje({ ...base, hora: null });
    const s = ics(dia.adjunto!.content);
    expect(s).toContain("DTSTART;VALUE=DATE:20261220");
    expect(s).toContain("DTEND;VALUE=DATE:20261221");
    expect(s).not.toContain("VALARM");
    expect(dia.enlaces!.google).toContain("dates=20261220%2F20261221");
  });
  it("REQ-11358: fecha ilegible → sin adjunto ni enlaces", () => {
    expect(calendarioDeViaje({ ...base, fecha: "pronto", hora: null })).toEqual({ adjunto: null, enlaces: null });
  });
});

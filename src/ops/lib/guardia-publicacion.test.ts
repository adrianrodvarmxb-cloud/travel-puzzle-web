import { describe, expect, it } from "vitest";
import { avisoReserva, conFechaDeHoy, fechaParaReserva, decidirRedes, decidirTipo, diaCdmx, esFallaDeContenido, MAX_CORRIDAS_DIA, MAX_INTENTOS, ordenReserva } from "./guardia-publicacion";

const base = { publicadoHoy: false, enCurso: false, fallida: null, corridasHoy: 0 };

describe("guardia de publicación diaria", () => {
  it("REQ-11232: si ya se publicó hoy no hace nada; si hay corrida en curso, espera", () => {
    expect(decidirTipo("guias", { ...base, publicadoHoy: true }).accion).toBe("nada");
    expect(decidirTipo("blog", { ...base, enCurso: true }).accion).toBe("esperar");
  });

  it("REQ-11232: una falla pasajera (humo 503, pruebas, deploy) se relanza sola, sin pedir OK, hasta 3 intentos", () => {
    const r = decidirTipo("guias", { ...base, corridasHoy: 1, fallida: { id: 48811373522, intento: 1, paso: "Prueba de humo (preview con las guías)" } });
    expect(r).toMatchObject({ accion: "relanzar", runId: 48811373522 });
    expect(decidirTipo("blog", { ...base, corridasHoy: 1, fallida: { id: 1, intento: 2, paso: "Publicar en Cloudflare (deploy con su humo y regreso automático)" } }).accion).toBe("relanzar");
    expect(decidirTipo("blog", { ...base, corridasHoy: 1, fallida: { id: 1, intento: MAX_INTENTOS, paso: "Pruebas" } }).accion).toBe("reserva");
  });

  it("REQ-11232: si el validador o la entrada fallaron, relanzar no sirve: se publica de la reserva", () => {
    expect(esFallaDeContenido("Validar y agregar a diario.json")).toBe(true);
    expect(esFallaDeContenido("Leer las guías")).toBe(true);
    expect(esFallaDeContenido("Prueba de humo (preview con el blog encendido)")).toBe(false);
    expect(decidirTipo("guias", { ...base, corridasHoy: 1, fallida: { id: 2, intento: 1, paso: "Validar y agregar a guias.json" } }).accion).toBe("reserva");
  });

  it("REQ-11232: si la tarea programada no corrió (límite de la cuenta), se publica de la reserva", () => {
    const r = decidirTipo("blog", base);
    expect(r.accion).toBe("reserva");
    expect(r.motivo).toContain("no hubo corrida hoy");
  });

  it("REQ-11232: con demasiadas corridas hoy solo avisa (no entra en ciclo)", () => {
    expect(decidirTipo("guias", { ...base, corridasHoy: MAX_CORRIDAS_DIA, fallida: { id: 3, intento: 1, paso: "Pruebas" } }).accion).toBe("alerta");
  });

  it("REQ-11232: redes se lanzan si el blog salió y nadie las lanzó; no si el blog sigue o ya corrieron", () => {
    expect(decidirRedes({ rutaBlogHoy: "/blog/europa/x", corridaHoy: false, blogEnCurso: false }).accion).toBe("lanzar");
    expect(decidirRedes({ rutaBlogHoy: "/blog/europa/x", corridaHoy: true, blogEnCurso: false }).accion).toBe("nada");
    expect(decidirRedes({ rutaBlogHoy: "/blog/europa/x", corridaHoy: false, blogEnCurso: true }).accion).toBe("nada");
    expect(decidirRedes({ rutaBlogHoy: null, corridaHoy: false, blogEnCurso: false }).accion).toBe("nada");
  });

  it("REQ-11232: día de CDMX (UTC-6) y su inicio en UTC", () => {
    expect(diaCdmx(new Date("2026-12-12T03:30:00Z"))).toEqual({ hoy: "2026-12-11", desdeUtc: "2026-12-11T06:00:00.000Z" });
    expect(diaCdmx(new Date("2026-12-11T06:10:00Z")).hoy).toBe("2026-12-11");
  });

  it("REQ-11232: la pieza de reserva sale con la fecha de hoy, sin updatedAt, sin tocar lo demás; la más antigua primero", () => {
    const p = conFechaDeHoy({ slug: "x", publishedAt: "2026-12-01", updatedAt: "2026-12-02", en: { title: "t" } }, "2026-12-11");
    expect(p).toEqual({ slug: "x", publishedAt: "2026-12-11", en: { title: "t" } });
    expect(ordenReserva(["2026-12-12-b.json", "LEEME.md", "2026-12-11-a.json"])).toEqual(["2026-12-11-a.json", "2026-12-12-b.json"]);
  });

  it("REQ-11232: avisa cuando la reserva baja de 3", () => {
    expect(avisoReserva({ blog: 3, guias: 5 })).toBeNull();
    expect(avisoReserva({ blog: 1, guias: 4 })).toContain("blog 1");
  });

  it("REQ-11232: al guardar en la reserva se valida con el día siguiente (hoy ya tiene sus 5 guías y su entrada)", () => {
    expect(fechaParaReserva("2026-12-12")).toBe("2026-12-13");
    expect(fechaParaReserva("2026-12-31")).toBe("2027-01-01");
  });
});

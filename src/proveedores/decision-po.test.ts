// REQ-11593: el sitio ejecuta la decisión que Adri tocó en WhatsApp (cerrar preguntas en la ficha o dejarlas abiertas).
import { describe, it, expect, vi } from "vitest";
import { decidirPorWhatsApp } from "./decision-po";
import type { Pregunta } from "./lib/preguntas";

const p = (id: string, es: string, cerrada: string | null = null): Pregunta => ({ id, tema: "alta", es, en: es, req: null, desde: "2026-11-11", cerrada });
const prov = { id: "prov_1", nombre: "Destino Colombia", preguntas: [p("dc:04", "Términos vigentes."), p("dc:05", "Comentarios al acuerdo.")] };
const repo = () => ({ todos: vi.fn(async () => [prov] as never), guardarPreguntas: vi.fn(async () => {}) });

describe("REQ-11593: decidirPorWhatsApp", () => {
  it("REQ-11593: «cerrar» marca cerradas solo esas preguntas (sin borrar) y lo confirma", async () => {
    const r = repo();
    const out = await decidirPorWhatsApp("cerrar prov_1 dc:04", { repo: r, hoy: "2026-12-18T17:00:00Z" });
    expect(out).toEqual({ ok: true, respuesta: "Listo: cerré en la ficha de Destino Colombia: Términos vigentes. Sigue abierta: Comentarios al acuerdo." });
    const [id, preguntas] = r.guardarPreguntas.mock.calls[0] as unknown as [string, Pregunta[]];
    expect(id).toBe("prov_1");
    expect(preguntas.map((x) => x.cerrada)).toEqual(["2026-12-18T17:00:00Z", null]);
  });
  it("REQ-11593: «dejar» no toca la base y lo confirma", async () => {
    const r = repo();
    expect(await decidirPorWhatsApp("dejar prov_1", { repo: r, hoy: "x" })).toEqual({ ok: true, respuesta: "Ok, las preguntas de Destino Colombia siguen abiertas en la ficha." });
    expect(r.guardarPreguntas).not.toHaveBeenCalled();
  });
  it("REQ-11593: proveedor desconocido o preguntas ya cerradas → lo dice sin escribir", async () => {
    const r = repo();
    expect((await decidirPorWhatsApp("cerrar otro dc:04", { repo: r, hoy: "x" })).ok).toBe(false);
    expect((await decidirPorWhatsApp("cerrar prov_1 zz:99", { repo: r, hoy: "x" })).respuesta).toMatch(/ya estaban cerradas|no encontré/i);
    expect(r.guardarPreguntas).not.toHaveBeenCalled();
  });
});

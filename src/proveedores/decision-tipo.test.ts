// REQ-11594: el sitio guarda la categoría que Adri tocó para un tipo nuevo.
import { describe, it, expect, vi } from "vitest";
import { decidirTipoPorWhatsApp } from "./decision-tipo";

const cats = [{ id: "9000028", nombre: "Espectáculos" }];
const deps = () => ({ db: { run: vi.fn(async () => {}) }, categorias: (p: string) => (p === "tangol" ? cats : null), ahora: "2026-12-18T17:00:00Z" });

describe("REQ-11594: decidirTipoPorWhatsApp", () => {
  it("REQ-11594: categoría del mapeo → guarda la fila y lo confirma", async () => {
    const d = deps();
    expect(await decidirTipoPorWhatsApp("tipo tangol 9000028 SHOW|CENA FIN DE AÑO", d)).toEqual({ ok: true, respuesta: "Listo: SHOW|CENA FIN DE AÑO va a «Espectáculos». Se aplica a sus tours en la siguiente corrida diaria del catálogo." });
    expect(d.db.run.mock.calls[0].slice(1)).toEqual(["tangol", "SHOW|CENA FIN DE AÑO", "9000028", 0, "2026-12-18T17:00:00Z"]);
  });
  it("REQ-11594: «nueva» → guarda nueva = 1 sin categoría", async () => {
    const d = deps();
    expect((await decidirTipoPorWhatsApp("tipo tangol nueva CLASES|SPANISH LESSONS", d)).respuesta).toMatch(/^Anotado: CLASES\|SPANISH LESSONS necesita categoría nueva/);
    expect(d.db.run.mock.calls[0].slice(1)).toEqual(["tangol", "CLASES|SPANISH LESSONS", null, 1, "2026-12-18T17:00:00Z"]);
  });
  it("REQ-11594: categoría o proveedor que no están en el mapeo → no escribe", async () => {
    const d = deps();
    expect((await decidirTipoPorWhatsApp("tipo tangol 123 SHOW|X", d)).ok).toBe(false);
    expect((await decidirTipoPorWhatsApp("tipo otro 9000028 SHOW|X", d)).ok).toBe(false);
    expect(d.db.run).not.toHaveBeenCalled();
  });
});

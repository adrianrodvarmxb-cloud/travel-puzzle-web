import { describe, expect, it } from "vitest";
import { DEFAULT_DICTIONARY as D, DEFAULT_MAPPINGS as M } from "../index";
import { classify } from "../../lib/classify";

/** REQ-11008 (lote 04): definiciones G-R4, G-R7 y G-R8 del PO (15-11-2026): las categorías de Tangol se quedan como estaban. */
const clasifica = (categoriaId: string, durationMinutes: number | null) =>
  classify({ proveedor: "tangol", categoriaId, precio: 50, durationMinutes, titulo: "Salida de prueba" }, D, M);

describe("REQ-11008 lote 04: categorías de Tangol sin reclasificar", () => {
  // REQ-10702
  it("REQ-10702: «Excursiones en barco y costa» (9000008) sigue como Tour · Playa y mar · En barco", () => {
    const cat = M.tangol.categorias.find((c) => c.id === "9000008");
    expect(cat?.nombre_es).toBe("Excursiones en barco y costa");
    for (const dur of [null, 240]) {
      const r = clasifica("9000008", dur);
      expect(r.formato).toBe("tour");
      expect(r.temas).toEqual(["playa-mar"]);
      expect(r.atributos).toContain("medio:barco");
    }
  });

  // REQ-10705
  it("REQ-10705: los paquetes 9000018 a 9000025 siguen como Circuito fijo, con cualquier duración", () => {
    for (let n = 9000018; n <= 9000025; n++) {
      const id = String(n);
      const cat = M.tangol.categorias.find((c) => c.id === id);
      expect(cat?.formato, id).toBe("circuito");
      for (const dur of [null, 240, 4320]) {
        const r = clasifica(id, dur);
        expect(r.formato, `${id} ${dur}`).toBe("circuito");
        expect(r.reglaFormato, `${id} ${dur}`).toBe(`fijo tangol:${id}`);
        expect(r.formato, `${id} ${dur}`).not.toBe("por-revisar");
      }
    }
  });

  // REQ-10706
  it("REQ-10706: Escapadas (9000020) y self-drive (9000022) quedan como Circuito, sin formato nuevo", () => {
    for (const id of ["9000020", "9000022"]) {
      const r = clasifica(id, 4320);
      expect(r.formato).toBe("circuito");
      expect(r.reglaFormato).toBe(`fijo tangol:${id}`);
      expect(r.temas).toEqual([]);
    }
  });
});

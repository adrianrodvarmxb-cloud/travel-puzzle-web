import { describe, expect, it } from "vitest";
import type { Dia, PiezaVista } from "@/itinerario/lib/view";
import { guionDeVideo, MAX_ESCENAS } from "./guion";

const p = (x: Partial<PiezaVista>) => ({ ref: "SOL-SECRETO-1", titulo: "Tokio", estado: "confirmada", foto: "/img/a.webp", credito: null, ...x }) as PiezaVista;
const dias = (...piezas: PiezaVista[]): Dia[] => [{ fecha: "2027-03-10", piezas }];

describe("REQ-12508: guion del video del viaje", () => {
  it("REQ-12508: solo lo no cancelado y con foto permitida, sin folios ni precios", () => {
    const g = guionDeVideo(dias(p({}), p({ titulo: "Sin foto", foto: null }), p({ titulo: "Cancelada", estado: "cancelada" }), p({ titulo: "Fuji $2,500 MXN", foto: "/img/b.webp", credito: "Foto: X" })), "es");
    expect(g.map((e) => e.titulo)).toEqual(["Tokio", "Fuji"]);
    expect(g[1].credito).toBe("Foto: X");
    expect(JSON.stringify(g)).not.toMatch(/SOL-SECRETO|2,500|MXN/);
  });
  it("REQ-12508: no repite foto y tiene tope", () => {
    expect(guionDeVideo(dias(p({}), p({})), "es")).toHaveLength(1);
    expect(guionDeVideo(dias(...Array.from({ length: 30 }, (_, i) => p({ foto: `/img/${i}.webp` }))), "es")).toHaveLength(MAX_ESCENAS);
  });
});

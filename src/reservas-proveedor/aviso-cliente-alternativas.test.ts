import { describe, it, expect, vi } from "vitest";
import { avisarCliente, type DepsAvisoCliente } from "./resolucion";
import { correoRespaldo } from "./lib/aviso-cliente";
import type { Solicitud } from "./repo";

const s = { ref: "SOL-20261212-106D", detalle: { viaje: "Patagonia", fecha: "2026-12-20", hora: null, personas: 2, puntoEncuentro: null }, confirmacionProveedor: null } as unknown as Solicitud;
const alt = { calendarioUrl: "https://tp.test/viajes/argentina/patagonia", alternativas: [{ titulo: "Glaciar", url: "https://tp.test/tours/g" }] };

describe("REQ-11360: el «no hubo lugar» de bajo solicitud lleva alternativas y calendario", () => {
  it("REQ-11360: correo de respaldo (rechazada, sin liberar) con «No se te cobra nada», calendario y alternativas", async () => {
    const correo = vi.fn(async (_m: { text: string; html: string }) => undefined);
    const alternativas = vi.fn(async () => alt);
    const d: DepsAvisoCliente = { cliente: vi.fn(async () => ({ telefono: "", idioma: "es" as const, nombre: "Ana", email: "ana@example.com", slug: null, destino: null })), correo, logoUrl: "https://tp.test/l.png", alternativas };
    expect(await avisarCliente(s, "rechazada", { liberada: false }, d)).toBe("correo");
    expect(alternativas).toHaveBeenCalledWith("SOL-20261212-106D");
    const m = correo.mock.calls[0][0];
    expect(m.text).toContain("No se te cobra nada");
    expect(m.text).toContain("Ver otras fechas de este mismo tour: https://tp.test/viajes/argentina/patagonia");
    expect(m.text).toContain("- Glaciar: https://tp.test/tours/g");
  });
  it("REQ-11360: en «confirmada» nunca se pintan alternativas", () => {
    const m = correoRespaldo({ estado: "confirmada", folio: "SOL-1", telefono: "", idioma: "es", nombre: "Ana", email: "a@b.c", viaje: "X", confirmacion: "C1", alternativas: alt }, "l");
    expect(m!.html).not.toContain("data-alternativas");
  });
});

import { describe, expect, it } from "vitest";
import { registrarVoy, type VoyDeps } from "./voy";
import { puedeConfirmar, VOY_COPY } from "./lib/voy";
import { RESERVA_LANGS } from "./lib/reserva-extras";

const record = { refNumber: "6782-1-1", status: "active", eventUtcDate: "2026-12-24 10:00:00", tourExternalId: 6782 };
const token = "t".repeat(20);
function deps(over: Partial<VoyDeps> = {}) {
  const log: string[][] = [], marcas = new Set<string>();
  const d: VoyDeps = {
    ahora: new Date("2026-12-24T09:00:00Z"),
    reserva: async () => record,
    duracion: async () => "2:00",
    marcas: async () => marcas,
    marcar: async (_ref, k) => { marcas.add(k); },
    enviarGuia: async (ref, texto) => { log.push([ref, texto]); },
    ...over,
  };
  return { d, log, marcas };
}

describe("REQ-12447: confirmar que va o avisar al guía", () => {
  it("REQ-12447: se ofrece desde 48 h antes hasta el fin, solo en reservas activas", () => {
    const at = (s: string) => puedeConfirmar(record, "2:00", new Date(s));
    expect([at("2026-12-22T09:59:00Z"), at("2026-12-22T10:00:00Z"), at("2026-12-24T12:00:00Z"), at("2026-12-24T12:01:00Z")]).toEqual([false, true, true, false]);
    expect(puedeConfirmar({ ...record, status: "canceled" }, "2:00", new Date("2026-12-24T09:00:00Z"))).toBe(false);
  });
  it("REQ-12447: «sí voy» solo se anota; «voy tarde» llega al guía una sola vez", async () => {
    const { d, log, marcas } = deps();
    expect(await registrarVoy(token, { aviso: "si" }, d)).toBe("ok");
    expect(log).toEqual([]);
    expect(await registrarVoy(token, { aviso: "tarde" }, d)).toBe("ok");
    expect(await registrarVoy(token, { aviso: "tarde" }, d)).toBe("already");
    expect(log).toEqual([["6782-1-1", "Hi, I'm running a few minutes late. I'm on my way."]]);
    expect([...marcas]).toEqual(["voy:si", "voy:tarde"]);
  });
  it("REQ-12447: si no se pudo avisar al guía no queda anotado; fuera de tiempo o inválido no pasa", async () => {
    const mal = deps({ enviarGuia: async () => { throw new Error("api"); } });
    await expect(registrarVoy(token, { aviso: "no_encuentro" }, mal.d)).rejects.toThrow("api");
    expect(mal.marcas.size).toBe(0);
    expect(await registrarVoy(token, { aviso: "x" }, deps().d)).toBe("invalid");
    expect(await registrarVoy(token, { aviso: "si" }, deps({ ahora: new Date("2026-12-20T00:00:00Z") }).d)).toBe("not_due");
    expect(await registrarVoy("corto", { aviso: "si" }, deps().d)).toBe("not_found");
  });
  it("REQ-12447: textos en los 6 idiomas", () => {
    for (const l of RESERVA_LANGS) expect(Object.values(VOY_COPY[l]).every(Boolean)).toBe(true);
  });
});

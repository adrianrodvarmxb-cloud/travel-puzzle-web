// REQ-10684, REQ-10678, REQ-10885: una lista con la forma de los tarifarios y avisos reales (matriz de categoría por
// temporada, suplementos, salidas con asterisco, calendario cerrado), con nombres y montos inventados.
import { describe, expect, it } from "vitest";
import ejemplo from "../../../tests/fixtures/proveedores/tarifarios/lista-ejemplo.json";
import { filtrarAlcance, leerLista } from "./cambios-lista";
import { decidirCambio } from "./cambios-regla";

const r = leerLista(ejemplo.lista);
const alcance = r.ok ? filtrarAlcance(r.lista) : { dentro: [], ignorados: [] };
const liga = { vigente: null, tripId: "t1", optionId: "o1" };
const estados = Object.fromEntries([
  ...alcance.dentro.map((c) => [c.id, decidirCambio(c, liga).estado]),
  ...alcance.ignorados.map((i) => [i.id, "ignorado"]),
]);

describe("REQ-10885: tarifarios de ejemplo de punta a punta", () => {
  it("REQ-10885: la lista completa se lee, también con un cierre de salidas", () => {
    expect(r).toMatchObject({ ok: true });
  });
  it.each(Object.entries(ejemplo.esperado))("REQ-10684: %s queda %s", (id, estado) => {
    expect(estados[id]).toBe(estado);
  });
  it("REQ-10678: sin viaje ligado ningún precio se aplica ni se manda a autorizar", () => {
    const sin = alcance.dentro.map((c) => decidirCambio(c, { vigente: null, tripId: null, optionId: null }).estado);
    expect(new Set(sin)).toEqual(new Set(["propuesta", "descartado"]));
  });
});

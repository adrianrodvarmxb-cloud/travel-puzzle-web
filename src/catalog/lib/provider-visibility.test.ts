import { describe, it, expect } from "vitest";

/** Las dos banderas encendidas: Tangol y sus partidos (REQ-11172). */
const ON = { TANGOL_ENABLED: "true", TANGOL_PARTIDOS_ENABLED: "true" };
import { hiddenProviders, providerWhere, providerSql, withProviderFilter, READ_OPERATIONS } from "./provider-visibility";

describe("visibilidad por proveedor (gate C de Tangol)", () => {
  it("REQ-3311: con TANGOL_ENABLED apagada, Tangol queda oculto", () => {
    expect(hiddenProviders({})).toEqual(["tangol", "tangol-partidos"]);
    expect(hiddenProviders({ TANGOL_ENABLED: "false" })).toEqual(["tangol", "tangol-partidos"]);
    expect(hiddenProviders({ TANGOL_ENABLED: "TRUE" })).toEqual(["tangol", "tangol-partidos"]);
  });

  it("REQ-3311: con TANGOL_ENABLED en \"true\", Tangol se ve; sin la de partidos, solo esos siguen ocultos", () => {
    expect(hiddenProviders({ TANGOL_ENABLED: "true" })).toEqual(["tangol-partidos"]);
    expect(hiddenProviders(ON)).toEqual([]);
  });

  it("REQ-11172: los partidos de Tangol tienen su propia bandera y nunca se ven con Tangol apagado", () => {
    expect(hiddenProviders({ TANGOL_ENABLED: "true", TANGOL_PARTIDOS_ENABLED: "false" })).toEqual(["tangol-partidos"]);
    expect(hiddenProviders({ TANGOL_ENABLED: "false", TANGOL_PARTIDOS_ENABLED: "true" })).toEqual(["tangol", "tangol-partidos"]);
    expect(providerSql({ TANGOL_ENABLED: "true" }, "t")).toBe(` AND "t"."providerId" NOT IN ('tangol-partidos')`);
  });

  it("REQ-3311: el filtro de Prisma descarta los proveedores ocultos y desaparece al encenderlos", () => {
    expect(providerWhere({})).toEqual({ providerId: { notIn: ["tangol", "tangol-partidos"] } });
    expect(providerWhere(ON)).toEqual({});
  });

  it("REQ-3311: el fragmento de SQL usa la tabla indicada y se vacía al encender", () => {
    expect(providerSql({}, "t")).toBe(` AND "t"."providerId" NOT IN ('tangol', 'tangol-partidos')`);
    expect(providerSql({})).toBe(` AND "Tour"."providerId" NOT IN ('tangol', 'tangol-partidos')`);
    expect(providerSql(ON, "t")).toBe("");
  });

  it("REQ-3311: solo acepta identificadores de proveedor seguros (nada de SQL inyectado)", () => {
    expect(() => providerSql({}, 'x" OR 1=1 --')).toThrow();
  });
});

describe("filtro pegado a la consulta", () => {
  it("REQ-3311: conserva el where original y agrega el proveedor oculto", () => {
    expect(withProviderFilter({ where: { isActive: true }, take: 5 }, {})).toEqual({
      where: { isActive: true, providerId: { notIn: ["tangol", "tangol-partidos"] } }, take: 5,
    });
  });

  it("REQ-3311: una consulta sin where recibe solo el filtro", () => {
    expect(withProviderFilter({}, {})).toEqual({ where: { providerId: { notIn: ["tangol", "tangol-partidos"] } } });
  });

  it("REQ-3311: si la consulta ya pide un proveedor, manda ella (el sync no se rompe)", () => {
    const args = { where: { providerId: "tangol" } };
    expect(withProviderFilter(args, {})).toBe(args);
  });

  it("REQ-3311: con la bandera encendida no cambia nada", () => {
    const args = { where: { isActive: true } };
    expect(withProviderFilter(args, ON)).toBe(args);
  });

  it("REQ-3311: la lista de lecturas cubre las operaciones que devuelven tours", () => {
    expect(READ_OPERATIONS).toContain("findMany");
    expect(READ_OPERATIONS).toContain("count");
    expect(READ_OPERATIONS).toContain("groupBy");
    expect(READ_OPERATIONS).not.toContain("upsert");
  });
});

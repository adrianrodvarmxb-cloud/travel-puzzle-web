import { describe, it, expect } from "vitest";

/** Las dos banderas encendidas: Tangol y sus partidos (REQ-11172). */
const ON = { TANGOL_ENABLED: "true", TANGOL_PARTIDOS_ENABLED: "true" };
import { hiddenProviders, providerWhere, providerSql, withProviderFilter, READ_OPERATIONS, visibleProviders, visibleProvidersJson } from "./provider-visibility";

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
    expect(providerSql({ TANGOL_ENABLED: "true" }, "t")).toBe(` AND "t"."providerId" IN ('freetour', 'tangol')`); // REQ-11437: lista de permitidos
  });

  // REQ-11437: desde el candado de publicación el filtro es una lista de permitidos (alta + bandera), no de ocultos.
  it("REQ-3311, REQ-11437: el filtro de Prisma deja fuera a los proveedores apagados y los suma al encenderlos", () => {
    expect(providerWhere({})).toEqual({ providerId: { in: ["freetour"] } });
    expect(providerWhere(ON)).toEqual({ providerId: { in: ["freetour", "tangol", "tangol-partidos"] } });
  });

  it("REQ-3311, REQ-11437: el fragmento de SQL usa la tabla indicada y suma a los proveedores al encender", () => {
    expect(providerSql({}, "t")).toBe(` AND "t"."providerId" IN ('freetour')`);
    expect(providerSql({})).toBe(` AND "Tour"."providerId" IN ('freetour')`);
    expect(providerSql(ON, "t")).toBe(` AND "t"."providerId" IN ('freetour', 'tangol', 'tangol-partidos')`);
  });

  it("REQ-11437: un proveedor sin alta nunca se ve, aunque llegue a la base o alguien prenda algo", () => {
    expect(visibleProviders(ON)).not.toContain("proveedor-nuevo");
    expect(visibleProviders(ON, ["freetour", "proveedor-nuevo"])).toEqual(["freetour", "proveedor-nuevo"]); // con alta sí
    expect(visibleProviders({}, ["tangol"])).toEqual([]); // el alta no salta la bandera
    expect(providerSql(ON, "t")).not.toMatch(/proveedor-nuevo/);
    expect(JSON.parse(visibleProvidersJson(ON))).toEqual(["freetour", "tangol", "tangol-partidos"]);
  });

  it("REQ-3311: solo acepta identificadores de proveedor seguros (nada de SQL inyectado)", () => {
    expect(() => providerSql({}, 'x" OR 1=1 --')).toThrow();
  });
});

describe("filtro pegado a la consulta", () => {
  it("REQ-3311: conserva el where original y agrega el proveedor oculto", () => {
    expect(withProviderFilter({ where: { isActive: true }, take: 5 }, {})).toEqual({
      where: { isActive: true, providerId: { in: ["freetour"] } }, take: 5, // REQ-11437
    });
  });

  it("REQ-3311: una consulta sin where recibe solo el filtro", () => {
    expect(withProviderFilter({}, {})).toEqual({ where: { providerId: { in: ["freetour"] } } }); // REQ-11437
  });

  it("REQ-3311: si la consulta ya pide un proveedor, manda ella (el sync no se rompe)", () => {
    const args = { where: { providerId: "tangol" } };
    expect(withProviderFilter(args, {})).toBe(args);
  });

  it("REQ-3311, REQ-11437: con la bandera encendida el filtro solo deja a los proveedores con alta", () => {
    const args = { where: { isActive: true } };
    expect(withProviderFilter(args, ON)).toEqual({ where: { isActive: true, providerId: { in: ["freetour", "tangol", "tangol-partidos"] } } });
  });

  it("REQ-3311: la lista de lecturas cubre las operaciones que devuelven tours", () => {
    expect(READ_OPERATIONS).toContain("findMany");
    expect(READ_OPERATIONS).toContain("count");
    expect(READ_OPERATIONS).toContain("groupBy");
    expect(READ_OPERATIONS).not.toContain("upsert");
  });
});

describe("providerSql porId", () => {
  it("REQ-11412: con porId le quita el índice a providerId (+) sin cambiar el filtro", () => {
    expect(providerSql({}, "Tour", { porId: true })).toBe(` AND +"Tour"."providerId" IN ('freetour')`);
    expect(providerSql({}, "Tour")).toBe(` AND "Tour"."providerId" IN ('freetour')`);
  });
});

describe("REQ-11412 soloProveedoresVisibles", () => {
  it("REQ-11412 deja pasar solo proveedores con alta y bandera encendida", async () => {
    const { soloProveedoresVisibles } = await import("./provider-visibility");
    const visible = soloProveedoresVisibles({ TANGOL_ENABLED: "false" });
    expect(visible({ providerId: "freetour" })).toBe(true);
    expect(visible({ providerId: "tangol" })).toBe(false);
    expect(visible({ providerId: "proveedor-sin-alta" })).toBe(false);
    expect(visible({ providerId: null })).toBe(false);
  });
});

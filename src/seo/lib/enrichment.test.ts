import { describe, expect, it } from "vitest";
import { indexableEnrichment, indexableProvider, PROVIDER_ENRICHMENT, PROVIDER_INDEXABLE, providerRobots } from "./enrichment";

describe("REQ-570: interruptor de enriquecimiento indexable por proveedor", () => {
  // REQ-11197 reemplaza la decisión C2 para FREETOUR: permiso escrito (Elías, 7-12-2026) y decisión del PO (10-12-2026).
  it("REQ-11197: FREETOUR ya se enriquece, como los demás proveedores", () => {
    expect(indexableEnrichment("freetour")).toBe(true);
    expect(indexableEnrichment(" FreeTour ")).toBe(true);
    expect(indexableEnrichment("propios")).toBe(true);
    expect(indexableEnrichment("agencia:extime-travel")).toBe(true);
    expect(indexableEnrichment("bemyguest")).toBe(true);
  });
  it("REQ-570 / REQ-11197: la tabla sigue congelada y reversible en una línea (freetour: true; regresar = false)", () => {
    expect(Object.isFrozen(PROVIDER_ENRICHMENT)).toBe(true);
    expect(PROVIDER_ENRICHMENT).toEqual({ freetour: true });
  });
});

describe("REQ-830: «noindex hasta su permiso» por proveedor (PO, 6 nov 2026, 22:36)", () => {
  // REQ-11197: el permiso llegó; FREETOUR se indexa.
  it("REQ-11197: las fichas de FREETOUR se indexan, como las de los demás proveedores", () => {
    expect(indexableProvider("freetour")).toBe(true);
    expect(indexableProvider(" FreeTour ")).toBe(true);
    expect(indexableProvider("propios")).toBe(true);
    expect(indexableProvider("agencia:extime-travel")).toBe(true);
    expect(indexableProvider("bemyguest")).toBe(true);
  });
  it("REQ-11197: sin robots propio para FREETOUR (decide la página, como para los demás)", () => {
    expect(providerRobots("freetour")).toBeNull();
    expect(providerRobots(undefined)).toBeNull();
    expect(providerRobots("agencia:extime-travel")).toBeNull();
  });
  it("REQ-830 / REQ-11197: tabla congelada y reversible en una línea (freetour: true; regresar = false)", () => {
    expect(Object.isFrozen(PROVIDER_INDEXABLE)).toBe(true);
    expect(PROVIDER_INDEXABLE).toEqual({ freetour: true });
  });
  it("REQ-834: la prueba de humo deduce el noindex del enriquecimiento; ambas tablas apagan a los mismos proveedores", () => {
    const off = (t: Readonly<Record<string, boolean>>) => Object.keys(t).filter((k) => t[k] === false).sort();
    expect(off(PROVIDER_INDEXABLE)).toEqual(off(PROVIDER_ENRICHMENT));
  });
});

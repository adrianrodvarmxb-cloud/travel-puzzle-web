import { describe, expect, it } from "vitest";
import { providerCities, type TripCitiesDb } from "./load";

describe("Ciudades de un proveedor de complementos", () => {
  it("REQ-121: junta las ciudades de los viajes de la agencia, sin repetir", async () => {
    const db: TripCitiesDb = { trip: { findMany: async (args) => {
      expect(args.where.agency.name.contains).toBe("Big Bus");
      return [{ cities: ["Londres", "París"] }, { cities: ["Londres", ""] }, { cities: null }];
    } } };
    expect(await providerCities(db, "Big Bus")).toEqual(["Londres", "París"]);
  });

  it("REQ-121: si la base falla, lista vacía (no rompe la página)", async () => {
    const db: TripCitiesDb = { trip: { findMany: async () => { throw new Error("D1"); } } };
    expect(await providerCities(db, "Big Bus")).toEqual([]);
  });

  it("REQ-147: solo cuenta viajes publicados (un borrador no anuncia su ciudad)", async () => {
    const rows = [{ status: "published", cities: ["Londres"] }, { status: "draft", cities: ["Mascate"] }, { status: "hidden", cities: ["Oslo"] }];
    const db: TripCitiesDb = { trip: { findMany: async (args) => {
      expect(args.where.status).toBe("published");
      return rows.filter((r) => r.status === args.where.status);
    } } };
    expect(await providerCities(db, "Big Bus")).toEqual(["Londres"]);
  });

  it("REQ-11454: con memo, la lectura pasa por la caché con la llave del proveedor (una lectura de D1 por vencimiento)", async () => {
    let lecturas = 0;
    const db: TripCitiesDb = { trip: { findMany: async () => { lecturas++; return [{ cities: ["Londres"] }]; } } };
    const guardado = new Map<string, string[]>();
    const llaves: string[] = [];
    const memo = async (provider: string, load: () => Promise<string[]>) => {
      llaves.push(provider);
      if (!guardado.has(provider)) guardado.set(provider, await load());
      return guardado.get(provider)!;
    };
    expect(await providerCities(db, "Big Bus", memo)).toEqual(["Londres"]);
    expect(await providerCities(db, "Big Bus", memo)).toEqual(["Londres"]);
    expect(lecturas).toBe(1);
    expect(llaves).toEqual(["Big Bus", "Big Bus"]);
  });

  it("REQ-11454: si la base falla con memo, el error no se guarda en la caché y la página recibe lista vacía", async () => {
    const db: TripCitiesDb = { trip: { findMany: async () => { throw new Error("D1"); } } };
    const guardado = new Map<string, string[]>();
    const memo = async (provider: string, load: () => Promise<string[]>) => {
      const v = await load(); // si falla, cached() no guarda nada: la excepción sube
      guardado.set(provider, v);
      return v;
    };
    expect(await providerCities(db, "Big Bus", memo)).toEqual([]);
    expect(guardado.size).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { airaloLink, airaloSlug, createAiraloAdapter, AIRALO } from "./airalo";
import { chooseAction, probeAdapter } from "../lib/switch";
import { buildRegistryAdapters } from ".";
import { DEFAULT_REGISTRY, hubModel, probeRegistry } from "@/companions/lib/registry";
import { buildArmaTuViajeModel, parseTripQuery } from "../lib/page-model";

const q = { type: "esim" as const, cityCode: "jp-tokio", cityName: "Tokio", country: "JP", date: "2026-12-20", people: { adults: 2, children: 0 }, cartId: "c42", itemId: "airalo" };

describe("Adaptador Airalo (eSIM, deeplink de Travelpayouts)", () => {
  it("REQ-1647 / REQ-1639: redirector tp.media con marker 800669, proyecto 595791 y el programa Airalo documentado (p=8310, campaign_id=541)", () => {
    const u = new URL(airaloLink({ country: "JP", cartId: "c42", itemId: "airalo" }));
    expect(u.origin + u.pathname).toBe("https://tp.media/r");
    expect(u.searchParams.get("trs")).toBe("595791");
    expect(u.searchParams.get("p")).toBe("8310");
    expect(u.searchParams.get("campaign_id")).toBe("541");
    expect(AIRALO.marker).toBe("800669");
  });

  it("REQ-1647: SubID por pieza en el marker, solo letras, números y _", () => {
    const u = new URL(airaloLink({ country: "JP", cartId: "c-4/2", itemId: "air alo" }));
    expect(u.searchParams.get("marker")).toBe("800669.c42_airalo");
    expect(u.searchParams.get("marker")).toMatch(/^800669\.[A-Za-z0-9_]+$/);
  });

  it("REQ-1647: abre la eSIM del país en español latino (es-419)", () => {
    const inner = (c: string) => new URL(airaloLink({ country: c, cartId: "c", itemId: "i" })).searchParams.get("u");
    expect(inner("JP")).toBe("https://www.airalo.com/es-419/japan-esim");
    expect(inner("us")).toBe("https://www.airalo.com/es-419/united-states-esim");
    expect(inner("CZ")).toBe("https://www.airalo.com/es-419/czech-republic-esim");
    expect(inner("TR")).toBe("https://www.airalo.com/es-419/turkey-esim");
    expect(inner("HK")).toBe("https://www.airalo.com/es-419/hong-kong-esim");
  });

  it("REQ-11555: Macedonia del Norte y Macao usan el nombre de Airalo (north-macedonia y macao-sar-china daban 404, 19-12-2026)", () => {
    expect(airaloSlug("MK")).toBe("macedonia");
    expect(airaloSlug("MO")).toBe("macao");
  });

  it("REQ-1647: país sin eSIM de Airalo (Cuba) o desconocido = sin inventario; la tarjeta no sale", async () => {
    expect(airaloSlug("CU")).toBeNull();
    expect(airaloSlug("")).toBeNull();
    expect(airaloSlug("XX")).toBeNull();
    const a = createAiraloAdapter();
    expect((await a.availability("x", { ...q, country: "CU" })).available).toBe(false);
    expect(await a.search({ ...q, country: "CU" })).toEqual([]);
  });

  it("REQ-1647 / REQ-323: con Airalo la tarjeta de eSIM es «Ver opciones» y «Lo reservas con Airalo», no el asesor", async () => {
    const a = createAiraloAdapter();
    expect(a.mode).toBe("deeplink");
    expect(a.chargedBy).toBe("Airalo");
    const probe = await probeAdapter(a, q);
    expect(probe.result).toBe("inventory");
    const action = chooseAction("esim", [probe], { whatsapp: "525536490320" }, { cityName: "Tokio", dateFrom: "2026-12-20", people: q.people });
    expect(action).toMatchObject({ kind: "deeplink", label: "Ver opciones", adapterId: "airalo" });
  });

  it("REQ-1647: el registro arma el adaptador de Airalo y no lo pinta en la sección Traslados", () => {
    const adapters = buildRegistryAdapters(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesFor: async () => [] });
    expect(adapters.airalo?.chargedBy).toBe("Airalo");
    const hub = hubModel(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesByEntry: {} });
    expect(hub.flatMap((g) => g.cards).some((c) => c.id === "airalo")).toBe(false);
  });

  it("REQ-1647, REQ-11555: en Arma tu viaje la eSIM sale con Airalo en Tokio y con Yesim en La Habana (REQ-11555 reemplaza «no sale en La Habana»)", async () => {
    const adapters = buildRegistryAdapters(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesFor: async () => [] });
    const model = async (country: string, cityName: string) => {
      const probes = await probeRegistry(DEFAULT_REGISTRY, adapters, { ...q, type: "tour", country, cityName, cityCode: `${country.toLowerCase()}-x` });
      const piece = { title: "Tour", date: "2026-12-20T08:00:00Z", cityName, people: q.people, country };
      return buildArmaTuViajeModel({ piece, query: parseTripQuery({}), advisor: { whatsapp: "525536490320" }, probes, flags: {}, now: Date.parse("2026-12-18T12:00:00Z") });
    };
    const jp = (await model("JP", "Tokio")).cards.find((c) => c.type === "esim");
    expect(jp?.action).toMatchObject({ kind: "deeplink", adapterId: "airalo" });
    expect(jp?.chargedBy).toBe("Airalo");
    const cu = (await model("CU", "La Habana")).cards.find((c) => c.type === "esim");
    expect(cu?.action).toMatchObject({ kind: "deeplink", adapterId: "yesim" });
    expect(cu?.chargedBy).toBe("Yesim");
  });
});

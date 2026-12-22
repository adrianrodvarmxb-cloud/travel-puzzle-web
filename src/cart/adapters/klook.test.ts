import { describe, expect, it } from "vitest";
import { createKlookAdapter, klookLink, klookPath } from "./travelpayouts";

const LISTA = { "pe-puno": "city/99999-puno", "mx-oaxaca": "city/3-oaxaca", "pt-lisboa": "city/1-lisboa", "it-roma": "city/2-roma" };
const q = { type: "tickets", cityName: "Puno", country: "PE", cartId: "c42", itemId: "klook" } as never;

describe("Klook por Travelpayouts", () => {
  it("REQ-11551: liga tp.media con p=4110, campaign_id=137 y marker 800669 con SubID por pieza", () => {
    const u = new URL(klookLink("city/99999-puno", { cartId: "c42", itemId: "klook" }));
    expect([u.searchParams.get("marker"), u.searchParams.get("p"), u.searchParams.get("campaign_id"), u.searchParams.get("u")])
      .toEqual(["800669.c42_klook", "4110", "137", "https://www.klook.com/es/city/99999-puno/"]);
  });

  it("REQ-11551: nunca donde hay Tiqets (Lisboa, Oaxaca) ni Go City (Roma), aunque estén en la lista", () => {
    expect(klookPath("PE", "Puno", LISTA)).toBe("city/99999-puno");
    expect(klookPath("MX", "Oaxaca", LISTA)).toBeNull();
    expect(klookPath("PT", "Lisboa", LISTA)).toBeNull();
    expect(klookPath("IT", "Roma", LISTA)).toBeNull();
    expect(klookPath("AR", "Mendoza", LISTA)).toBeNull();
  });

  it("REQ-11551: solo ofrece entradas; otro tipo o ciudad sin Klook no da nada", async () => {
    const a = createKlookAdapter(LISTA);
    expect(await a.search(q)).toHaveLength(1);
    expect(await a.search({ ...(q as object), type: "tour" } as never)).toEqual([]);
    expect(await a.search({ ...(q as object), cityName: "Mendoza", country: "AR" } as never)).toEqual([]);
    const [o] = await a.search(q);
    expect(await a.charge({ id: "it9", externalId: o.externalId, cartId: "c42" } as never, {} as never)).toEqual({ kind: "redirect", url: klookLink("city/99999-puno", { cartId: "c42", itemId: "it9" }) });
  });
});

describe("Lista real de Klook", () => {
  it("REQ-11551: la lista no trae ciudades con Tiqets ni Go City, y Puno sale con su página de Klook", () => {
    expect(klookPath("PE", "Puno")).toBe("destination/c21817-puno/1-things-to-do");
    expect(klookPath("PT", "Lisboa")).toBeNull();
    expect(klookPath("ES", "Madrid")).toBeNull();
    expect(klookPath("NI", "Granada")).toBeNull();
  });
});

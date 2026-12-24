import { describe, expect, it } from "vitest";
import { completeTripBlockView } from "@/ficha/lib/cross-sell-view";
import { candidatesFor } from "@/notifications/cross-sell";
import { holaflyPara } from "./holafly";

describe("Holafly en cada canal", () => {
  it("REQ-12289: liga y código, traducido; nunca en Cuba", () => {
    expect(holaflyPara("JP", "en")).toMatchObject({ title: "Internet on your trip with an eSIM", url: "https://holafly.sjv.io/yZ70B3" });
    expect(holaflyPara("CU-la-habana", "es")).toBeNull();
  });
  it("REQ-12289: en la ficha, salvo las de FREETOUR", () => {
    const f = { id: "1", provider: "tangol", lang: "es" as const, country: { code: "AR", name: "Argentina" } };
    expect(completeTripBlockView(f, [], null)?.esim?.url).toContain("holafly");
    expect(completeTripBlockView({ ...f, provider: "freetour" }, [], null)).toBeNull();
  });
  it("REQ-12289: en la venta cruzada de los correos, enlazando al sitio", () => {
    const c = candidatesFor({ cityName: "Roma", country: "IT", cityCode: "roma" }, [], false, "es");
    expect(c.find((x) => x.provider === "Holafly")).toMatchObject({ category: "esim", url: "/traslados" });
  });
});

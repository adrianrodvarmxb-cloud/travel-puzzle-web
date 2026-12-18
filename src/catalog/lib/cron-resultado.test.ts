import { describe, expect, it } from "vitest";
import { fallasSecundarias } from "./cron-resultado";

describe("REQ-11517: el cron de sync no reporta éxito si un paso secundario falló", () => {
  it("REQ-11517: sin errores (o apagados) no hay fallas", () => {
    expect(fallasSecundarias({ departures: "off", taxonomy: { ok: 3 }, taxonomyStored: "off" })).toEqual([]);
  });
  it("REQ-11517: un paso con { error } aparece con su nombre y su mensaje", () => {
    expect(fallasSecundarias({ departures: { error: "D1 caída" }, taxonomy: "off", taxonomyStored: { error: "sin 0046" } })).toEqual([
      "departures: D1 caída",
      "taxonomyStored: sin 0046",
    ]);
  });
});

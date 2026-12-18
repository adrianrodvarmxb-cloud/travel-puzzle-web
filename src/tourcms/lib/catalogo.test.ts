import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { extimeTourIdParaTrip, tcmsDeFuente } from "./catalogo";
import mapa from "../data/extime-tcms.json";
import { idFor } from "@/trips/lib/bulk-import";

const bundle = JSON.parse(readFileSync("imports/extime-2026-27.json", "utf8")) as {
  agency: { initials: string };
  trips: { ref: string; source: string }[];
};

describe("catálogo Extime → TourCMS", () => {
  it("REQ-11174: lee el ID TCMS de la fuente del programa", () => {
    expect(tcmsDeFuente("Programa Extime Travel (código VAM, TCMS 174; invierno 2026-27 V2)")).toBe(174);
    expect(tcmsDeFuente("Programa sin ID")).toBeNull();
    expect(tcmsDeFuente("TCMS 0")).toBeNull();
  });

  it("REQ-11174: el mapa cubre las 179 fichas del archivo de carga, sin IDs repetidos", () => {
    const esperado = Object.fromEntries(bundle.trips.map((t) => [t.ref, tcmsDeFuente(t.source)]));
    expect(mapa).toEqual(esperado);
    expect(Object.keys(mapa)).toHaveLength(179);
    expect(new Set(Object.values(mapa)).size).toBe(179);
  });

  it("REQ-11174: cada ficha `ext-<ref>` encuentra su producto; otras fichas no", () => {
    for (const t of bundle.trips) expect(extimeTourIdParaTrip(idFor(bundle.agency.initials, t.ref), mapa)).toBe(mapa[t.ref as keyof typeof mapa]);
    expect(extimeTourIdParaTrip("ext-vam", mapa)).toBe(174);
    expect(extimeTourIdParaTrip("bbt-lon", mapa)).toBeNull();
    expect(extimeTourIdParaTrip("ext-noexiste", mapa)).toBeNull();
    expect(extimeTourIdParaTrip("ext-constructor", mapa)).toBeNull();
  });
});

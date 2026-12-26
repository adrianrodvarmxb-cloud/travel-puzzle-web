import { describe, expect, it } from "vitest";
import { BUS_HREF, palabrasDeBus, pideBus, soloBus } from "./bus-turistico";
import { suggestTrips } from "./suggest";

describe("REQ-11826: «big bus» lleva al autobús turístico", () => {
  it("REQ-11826: sin lugar, a la sección con todas las ciudades; con lugar, sigue la búsqueda", () => {
    for (const q of ["Big Bus", "bigbus", "bus turístico", "autobuses turísticos", "hop-on hop-off", "tour hop on hop off", "tootbus"]) expect(soloBus(q), q).toBe(true);
    for (const q of ["bus turistico paris", "big bus dubai"]) { expect(pideBus(q), q).toBe(true); expect(soloBus(q), q).toBe(false); }
    for (const q of ["busan", "bus ida y vuelta glaciar", "free tour"]) expect(pideBus(q), q).toBe(false);
    expect(BUS_HREF).toBe("/traslados#transporte-turistico");
  });
  it("REQ-11826: encuentra el boleto aunque el título no diga la marca, y no confunde marcas", () => {
    const v = (id: string, title: string, provider: string) => ({ id, title, path: `/viajes/${id}`, countries: ["FR"], cities: ["París"], places: "Francia", otras: palabrasDeBus({ title, provider, hopOn: /hop-on/.test(title) }) });
    const trips = [v("a", "Bus turístico hop-on hop-off en París", "Big Bus Tours"), v("b", "Tootbus París, pase de 1 día", "Extime"), v("c", "Louvre guiado", "Extime")];
    expect(suggestTrips(trips, "big bus paris", 4).map((t) => t.id)).toEqual(["a"]);
    expect(suggestTrips(trips, "bus turistico paris", 4).map((t) => t.id)).toEqual(["a", "b"]);
  });
});

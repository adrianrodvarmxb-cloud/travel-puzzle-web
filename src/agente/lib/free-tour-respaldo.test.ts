// REQ-11742: free tours solo sin experiencia con costo. npx vitest run src/agente/lib/free-tour-respaldo.test.ts
import { describe, expect, it, vi } from "vitest";
import { buscarConRespaldo, lugarSoloFreeTour } from "./free-tour-respaldo";
import type { CountryNode } from "@/destinations/lib/catalog";
import type { ResultadoAgente } from "../buscar";

const t = (providerId: string, price = 10) => ({ providerId, kind: "tour", price, isFreeTour: price === 0 });
const ciudad = (name: string, o: object) => ({ name, freeTours: [], paidTours: [], ownTrips: [], transportTrips: [], ...o });
const tree = [
  { name: "Portugal", cities: [ciudad("Lisboa", { freeTours: [t("freetour", 0)], paidTours: [t("freetour", 20)] }), ciudad("Oporto", { freeTours: [t("freetour", 0)] })] },
  { name: "Argentina", cities: [ciudad("Buenos Aires", { freeTours: [t("freetour", 0)], paidTours: [t("tangol", 50)] }), ciudad("Salta (AR)", { freeTours: [t("freetour", 0)] })] },
  { name: "Reino Unido", cities: [ciudad("Londres", { freeTours: [t("freetour", 0)], transportTrips: [{ kind: "own" }] })] },
] as unknown as CountryNode[];
const x = (titulo: string, ciudad: string, lugares = "") => ({ slug: titulo, titulo, ciudades: [ciudad], lugares }) as unknown as ResultadoAgente;
const io = (pagados: ResultadoAgente[], libres: (q: string) => ResultadoAgente[]) => ({ conCosto: vi.fn(async () => pagados), freeTours: vi.fn(async (q: string) => libres(q)) });

describe("REQ-11742: free tours solo cuando no hay experiencia con costo", () => {
  it("REQ-11742: reconoce la ciudad o el país que solo tiene free tours; con algo con costo, null", () => {
    expect(lugarSoloFreeTour(tree, "Qué hacer de noche en LISBOA")).toBe("Lisboa");
    expect(lugarSoloFreeTour(tree, "tours en portugal")).toBe("Portugal");
    expect(lugarSoloFreeTour(tree, "free tour en Buenos Aires")).toBeNull();
    expect(lugarSoloFreeTour(tree, "argentina")).toBeNull();
    expect(lugarSoloFreeTour(tree, "salta, argentina")).toBe("Salta (AR)");
    expect(lugarSoloFreeTour(tree, "londres")).toBeNull();
    expect(lugarSoloFreeTour(tree, "asaltantes")).toBeNull();
  });
  it("REQ-11742: con una experiencia con costo no se buscan free tours, aunque los pidan", async () => {
    const b = io([x("Tango", "Buenos Aires")], () => [x("Centro", "Buenos Aires")]);
    expect((await buscarConRespaldo("free tour buenos aires", tree, b)).map((r) => r.titulo)).toEqual(["Tango"]);
    expect(b.freeTours).not.toHaveBeenCalled();
  });
  it("REQ-11742: un tour con costo de otra ciudad no tapa los free tours de la ciudad pedida; un circuito que la incluye sí cuenta", async () => {
    const libres = () => [x("Lisboa histórica", "Lisboa"), x("Madrid nocturno", "Madrid")];
    expect((await buscarConRespaldo("paseo nocturno lisboa", tree, io([x("Paseo nocturno", "Buenos Aires")], libres))).map((r) => r.titulo)).toEqual(["Lisboa histórica"]);
    expect((await buscarConRespaldo("lisboa", tree, io([x("Portugal en 8 días", "Oporto", "Lisboa, Oporto")], libres))).map((r) => r.titulo)).toEqual(["Portugal en 8 días"]);
  });
  it("REQ-11742: si la frase completa no trae ninguno del lugar, busca por el lugar; sin lugar ni resultados, lista vacía", async () => {
    const b = io([], (q) => (q === "Lisboa" ? [x("Alfama", "Lisboa")] : [x("Madrid nocturno", "Madrid")]));
    expect((await buscarConRespaldo("nocturno lisboa", tree, b)).map((r) => r.titulo)).toEqual(["Alfama"]);
    expect(await buscarConRespaldo("xyz", tree, io([], () => []))).toEqual([]);
  });
  it("REQ-12397: «islas del rosario» da el tour con costo que se llama así, no los que comparten una palabra; los free tours siguen de respaldo", async () => {
    const flojos = [x("Islas Uros", "Puno"), x("City Tour", "Rosario")];
    const libres = () => [{ ...x("Tour a las Islas del Rosario", "Cartagena (CO)"), precio: "Desde MXN $828" }, { ...x("Islas del Rosario a pie", "Cartagena (CO)"), precio: "Free tour: al final…" }];
    expect((await buscarConRespaldo("islas del rosario", tree, io(flojos, libres))).map((r) => r.titulo)).toEqual(["Tour a las Islas del Rosario"]);
    expect((await buscarConRespaldo("islas del rosario", tree, io(flojos, () => []))).map((r) => r.titulo)).toEqual(["Islas Uros", "City Tour"]);
  });
});

// REQ-12429: hay una ciudad que se llama «Tours» (Francia).
describe("REQ-12429: «tours en …» no se toma como la ciudad de Tours", () => {
  const conTours = [...tree, { name: "Francia", cities: [ciudad("Tours", { freeTours: [t("freetour", 0)] })] }] as unknown as CountryNode[];
  it("REQ-12429: manda el lugar que sí se pidió; «Tours» sola sigue siendo la ciudad", () => {
    expect(lugarSoloFreeTour(conTours, "tours en Buenos Aires")).toBeNull();
    expect(lugarSoloFreeTour(conTours, "tours en Salta")).toBe("Salta (AR)");
    expect(lugarSoloFreeTour(conTours, "tours")).toBeNull();
    expect(lugarSoloFreeTour(conTours, "Tours, Francia")).toBe("Tours");
  });
});

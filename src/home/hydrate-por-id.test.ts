import { describe, it, expect, vi, afterEach } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { hydrateCarouselItems } from "./load";

const row = (id: string, providerId: string) => ({
  id, externalId: 1, titleImageURL: "https://img/x.jpg", priceValue: 0, priceCurrency: "EUR", duration: "2h", rating: null, reviewsNumber: 0,
  providerTitle: null, providerId, categoryId: null, durationMinutes: 120, city: { translations: { es: "Roma" } },
  translations: [{ language: "es", title: `Tour ${id}` }],
});

afterEach(() => vi.unstubAllEnvs());

describe("tarjetas de los carruseles del inicio por llave primaria", () => {
  it("REQ-11454: lee los tours por id sin `providerId IN` (D1 recorría ~10,383 filas) y aplica el candado en memoria", async () => {
    vi.stubEnv("TANGOL_ENABLED", "false");
    const publico = { tour: { findMany: vi.fn(async () => { throw new Error("no debe usar el cliente con filtro de proveedor"); }) } } as unknown as PrismaClient;
    const findMany = vi.fn(async () => [row("a", "freetour"), row("b", "tangol"), row("c", "desconocido")]);
    const porId = { tour: { findMany } } as unknown as PrismaClient;
    const items = [{ source: "tour", id: "a" }, { source: "tour", id: "b" }, { source: "tour", id: "c" }] as never;
    const out = await hydrateCarouselItems(publico, items, [], porId);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect((findMany.mock.calls[0] as unknown as [{ where: unknown }])[0].where).toEqual({ id: { in: ["a", "b", "c"] } });
    expect(out.map((x) => (x.type === "tour" ? x.tour.id : x.trip.id))).toEqual(["a"]);
  });

  it("REQ-11454: sin cliente por id usa el público, que ya filtra en el where (como antes)", async () => {
    const findMany = vi.fn(async () => [row("a", "freetour")]);
    const prisma = { tour: { findMany } } as unknown as PrismaClient;
    const out = await hydrateCarouselItems(prisma, [{ source: "tour", id: "a" }] as never, []);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(out).toHaveLength(1);
  });
});

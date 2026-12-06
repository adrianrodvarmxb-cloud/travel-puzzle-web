import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { loadCityCard } from "./load";

// REQ-11116: la tarjeta de ciudad del mapa recomienda primero lo no FREETOUR (Regla A), con ORDEN_NO_FREETOUR_PRIMERO.
const row = (id: string, reviewsNumber: number, providerId: string) => ({ id, titleImageURL: null, rating: null, reviewsNumber, priceValue: 0, priceCurrency: "EUR", providerId, translations: [{ language: "es", title: id }] });
const free = [row("ft1", 900, "freetour"), row("ft2", 800, "freetour"), row("ft3", 700, "freetour"), row("tg", 50, "tangol")];
const prisma = (seen: { take?: number }[]) => ({
  trip: { findMany: async () => [] },
  city: { findMany: async () => [], findUnique: async () => ({ id: 7, countryId: 75, translations: { es: "Lima" } }) },
  tour: { count: async () => 4, findMany: async (q: { take?: number }) => { seen.push(q); return free.slice(0, q.take); } },
}) as unknown as PrismaClient;
const vis = { own: false, transport: false };

describe("REQ-11116: tarjeta de ciudad del mapa con lo no FREETOUR primero", () => {
  it("REQ-11116: apagada, los 3 con más reseñas como siempre", async () => {
    const card = await loadCityCard(7, { prisma: prisma([]), includePaid: false, vis });
    expect(card?.top.map((t) => t.id)).toEqual(["ft1", "ft2", "ft3"]);
  });
  it("REQ-11116: encendida, el tour no FREETOUR entra aunque tenga menos reseñas y va primero", async () => {
    const seen: { take?: number }[] = [];
    const card = await loadCityCard(7, { prisma: prisma(seen), includePaid: false, vis, orden: true });
    expect(card?.top.map((t) => t.id)).toEqual(["tg", "ft1", "ft2"]);
    expect(seen.every((q) => (q.take ?? 0) > 3)).toBe(true);
  });
});

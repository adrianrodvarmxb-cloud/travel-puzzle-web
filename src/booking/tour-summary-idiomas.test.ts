import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { getMoreTours } from "./tour-summary";

describe("getMoreTours: idiomas leídos", () => {
  it("REQ-11454: solo pide los títulos del idioma del correo y en (no los 6 idiomas)", async () => {
    const calls: unknown[] = [];
    const prisma = {
      tour: {
        findUnique: async () => ({ cityId: 1 }),
        findMany: async (q: unknown) => { calls.push(q); return [{ id: "t2", titleImageURL: "https://i/b.jpg", rating: 5, priceValue: 0, translations: [{ language: "es", title: "Visita" }] }]; },
      },
    } as unknown as PrismaClient;
    const out = await getMoreTours(prisma, 9, "es", "https://x", { includePaid: true });
    expect(out[0]?.title).toBe("Visita");
    for (const q of calls) expect((q as { select: { translations: { where: unknown } } }).select.translations.where).toEqual({ language: { in: ["es", "en"] } });
  });
});

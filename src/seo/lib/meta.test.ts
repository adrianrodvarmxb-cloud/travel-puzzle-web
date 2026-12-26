import { describe, it, expect } from "vitest";
import { SITE_META, tourMeta, clip } from "./meta";

describe("vista previa al compartir", () => {
  it("el sitio en español con su imagen", () => {
    expect(SITE_META.title).toBe("Travel Puzzle · Te armamos tu viaje");
    expect(SITE_META.description).toBe("Tours con guías locales en todo el mundo y Mila, asistente con IA, que te acompaña por WhatsApp.");
    expect(SITE_META.image).toBe("/og-2.jpg");
  });
  it("el tour lleva calificación y reseñas en el título, y su foto", () => {
    const m = tourMeta({ title: "Free Tour de Budapest", brief: "Recorre Budapest con un guía local.", rating: "4.83", reviews: 12703, image: "https://www.freetour.com/x.jpg" }, "es");
    expect(m.title).toBe("Free Tour de Budapest · ★ 4.8 (12,703 reseñas)");
    expect(m.description).toBe("Recorre Budapest con un guía local.");
    expect(m.image).toBe("https://www.freetour.com/x.jpg");
  });
  it("sin reseñas ni foto: título solo y la imagen general", () => {
    const m = tourMeta({ title: "Tour nuevo", brief: null, rating: null, reviews: 0, image: null }, "en");
    expect(m.title).toBe("Tour nuevo");
    expect(m.description).toBe(SITE_META.description);
    expect(m.image).toBe("/og-2.jpg");
  });
  it("corta la descripción sin romper palabras", () => {
    const s = clip("palabra ".repeat(40), 60);
    expect(s.length).toBeLessThanOrEqual(61);
    expect(s.endsWith("palabra…")).toBe(true);
  });
});

describe("REQ-11547: título del inicio en Google = lema + qué ofrecemos (Adri, tarjeta 18-12-2026 14:16 UTC)", () => {
  it("REQ-11547: en inglés el título de búsqueda sigue con el lema y qué ofrecemos", async () => {
    const { pageCopy } = await import("@/i18n/lib/copy");
    expect(pageCopy("en").home.title).toBe("We put your trip together: tours & experiences | Travel Puzzle");
  });
  it("REQ-11547: la vista previa al compartir sigue con el título firmado el 3 nov", async () => {
    const { pageCopy } = await import("@/i18n/lib/copy");
    expect(SITE_META.title).toBe("Travel Puzzle · Te armamos tu viaje");
    expect(pageCopy("es").home.ogTitle).toBe(SITE_META.title);
    expect(pageCopy("en").home.ogTitle).toBe("Travel Puzzle · We put your trip together");
  });
});

// REEMPLAZA en español a REQ-11547 (Adri, tarjeta «¿Qué título lleva el inicio en Google?», 18-12-2026 16:31 UTC).
describe("REQ-11581: el inicio en Google dice «viajes, circuitos y tours desde México»", () => {
  it("REQ-11581: título de búsqueda en español, 60 caracteres o menos, marca al inicio", async () => {
    const { pageCopy } = await import("@/i18n/lib/copy");
    expect(SITE_META.searchTitle).toBe("Travel Puzzle: viajes, circuitos y tours desde México");
    expect(SITE_META.searchTitle.length).toBeLessThanOrEqual(60);
    expect(pageCopy("es").home.title).toBe(SITE_META.searchTitle);
  });
  it("REQ-11581: descripción de búsqueda en español (≤ 160) y la vista previa al compartir no cambia", async () => {
    const { pageCopy } = await import("@/i18n/lib/copy");
    expect(SITE_META.searchDescription).toBe("Agencia de viajes desde México: circuitos, tours, free tours y traslados en todo el mundo, con precio final en pesos y Mila, asistente con IA, por WhatsApp.");
    expect(SITE_META.searchDescription.length).toBeLessThanOrEqual(160);
    expect(pageCopy("es").home.description).toBe(SITE_META.searchDescription);
    expect(SITE_META.description).toBe("Tours con guías locales en todo el mundo y Mila, asistente con IA, que te acompaña por WhatsApp.");
  });
});

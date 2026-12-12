import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// REQ-11013: las 8 tarjetas con foto pintan su imagen con el `CardImage` común (srcset, sizes, medidas y lazy).
const TARJETAS = [
  "src/components/home/v2/PopularDestinations.tsx",
  "src/components/tours/TourCard.tsx",
  "src/components/destinations/DestinationTourCard.tsx",
  "src/components/home/v2/FeaturedTours.tsx",
  "src/components/map/CityCard.tsx",
  "src/components/trips/OwnTripCard.tsx",
  "src/components/trips/CrossSellStrip.tsx",
  "src/components/destinations/hub/TopDestinations.tsx",
];

describe("REQ-11013: las 8 tarjetas usan CardImage", () => {
  it.each(TARJETAS)("REQ-11013: %s importa CardImage, le pasa sizes y no pinta la foto con <img> ni <Image> propios", (f) => {
    const src = readFileSync(f, "utf8");
    expect(src).toMatch(/import\s*\{[^}]*\bCardImage\b[^}]*\}\s*from\s*['"]@\/components\/ui\/CardImage['"]/);
    expect(src).toMatch(/<CardImage\b[^>]*\bsizes=/);
    expect(src).not.toMatch(/<img\b/);
    expect(src).not.toMatch(/<Image\b/);
  });

  it("REQ-11013: CardImage es lazy por omisión y solo se pide 'eager' explícito en el primer pliegue", () => {
    expect(readFileSync("src/components/ui/CardImage.tsx", "utf8")).toMatch(/loading = 'lazy'/);
    const eager = TARJETAS.filter((f) => /<CardImage\b[^>]*loading=\{?['"]eager['"]/.test(readFileSync(f, "utf8")));
    expect(eager).toEqual([]);
  });
});

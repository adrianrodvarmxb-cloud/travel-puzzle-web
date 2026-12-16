import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cardImageAttrs, CARD_WIDTHS, THUMB_WIDTHS } from "./card-image";
import { CardImage } from "@/components/ui/CardImage";

describe("REQ-11013: imagen común de tarjeta (srcset, sizes y medidas)", () => {
  it("REQ-11013: foto de FREETOUR en tarjeta: src a 640, srcset 320/480/640, sizes y medidas", () => {
    const a = cardImageAttrs("https://www.freetour.com/images/tours/1/a.jpg", { sizes: "33vw" });
    expect(a.src).toContain("/cdn-cgi/image/width=640");
    expect(a.srcSet).toBe(CARD_WIDTHS.map((w) => `https://travelpuzzle.com.mx/cdn-cgi/image/width=${w},quality=75,format=auto,fit=scale-down/https://www.freetour.com/images/tours/1/a.jpg ${w}w`).join(", "));
    expect(a.sizes).toBe("33vw");
    expect([a.width, a.height]).toEqual([640, 427]);
  });
  it("REQ-11013: miniatura: un solo ancho de 112 (2x de 56 px)", () => {
    const a = cardImageAttrs("https://www.freetour.com/x.jpg", { sizes: "56px", widths: THUMB_WIDTHS, width: 56, height: 56 });
    expect(a.src).toContain("width=112");
    expect([a.width, a.height]).toEqual([56, 56]);
  });
  it("REQ-11013: un origen que Transformations no lee se deja igual y sin srcset", () => {
    const a = cardImageAttrs("https://www.tangol.com/x.jpg", { sizes: "33vw" });
    expect(a.src).toBe("https://www.tangol.com/x.jpg");
    expect(a.srcSet).toBeUndefined();
  });
});

// REQ-11013: las 8 tarjetas con foto (auditoría 4-12-2026, H13) usan la imagen común, con lazy fuera del primer pliegue.
const TARJETAS = [
  "src/components/trips/OwnTripCard.tsx",
  "src/components/trips/CrossSellStrip.tsx",
  "src/components/home/v2/FeaturedTours.tsx",
  "src/components/home/v2/PopularDestinations.tsx",
  "src/components/tours/TourCard.tsx",
  "src/components/destinations/DestinationTourCard.tsx",
  "src/components/map/CityCard.tsx",
  "src/components/destinations/hub/TopDestinations.tsx",
];

describe("REQ-11013: las 8 tarjetas con foto usan CardImage", () => {
  it("REQ-11013: las 8 tarjetas con foto pintan su foto con <CardImage> (con sizes), sin <img> ni <Image> sueltos", () => {
    for (const f of TARJETAS) {
      const src = readFileSync(f, "utf8");
      expect(src, f).toMatch(/import \{ CardImage \} from '@\/components\/ui\/CardImage'/);
      const usos = src.match(/<CardImage\b[^>]*>/g) ?? [];
      expect(usos.length, f).toBeGreaterThan(0);
      for (const u of usos) expect(u, f).toMatch(/\bsizes=/);
      expect(src, f).not.toMatch(/<img\b|<Image\b/);
    }
  });

  it("REQ-11013: CardImage pinta srcset 320/480/640, sizes, width/height y loading=lazy por omisión; solo arriba del pliegue va eager", () => {
    const html = renderToStaticMarkup(createElement(CardImage, { src: "https://www.freetour.com/images/tours/1/a.jpg", alt: "Edimburgo", sizes: "33vw" }));
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('sizes="33vw"');
    expect(html).toContain('width="640"');
    expect(html).toContain('height="427"');
    for (const w of CARD_WIDTHS) expect(html).toContain(`width=${w},`);
    expect(CARD_WIDTHS).toEqual([320, 480, 640]);
    const eager = renderToStaticMarkup(createElement(CardImage, { src: "https://www.freetour.com/x.jpg", alt: "", sizes: "25vw", loading: "eager" }));
    expect(eager).toContain('loading="eager"');
    // Ninguna tarjeta fuerza eager salvo las 2 primeras de «Destinos top» (primer pliegue del hub).
    for (const f of TARJETAS) {
      const src = readFileSync(f, "utf8");
      if (f.endsWith("TopDestinations.tsx")) expect(src).toContain("loading={k < 2 ? 'eager' : 'lazy'}");
      else expect(src, f).not.toMatch(/loading=|priority/);
    }
  });
});

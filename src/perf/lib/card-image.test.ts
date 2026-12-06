import { describe, it, expect } from "vitest";
import { cardImageAttrs, CARD_WIDTHS, THUMB_WIDTHS } from "./card-image";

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

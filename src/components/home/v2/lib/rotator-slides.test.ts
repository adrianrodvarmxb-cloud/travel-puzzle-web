import { describe, it, expect } from "vitest";
import { slidesToMount, ROTATOR_WIDTH } from "./rotator-slides";

describe("REQ-11012: el carrusel de la home monta solo las fotos que hacen falta", () => {
  it("REQ-11012: monta la anterior (se desvanece), la visible y la siguiente (ya cargada)", () => {
    expect(slidesToMount(10, 0)).toEqual([9, 0, 1]);
    expect(slidesToMount(10, 5)).toEqual([4, 5, 6]);
    expect(slidesToMount(10, 9)).toEqual([8, 9, 0]);
  });
  it("REQ-11012: con una o dos fotos no repite índices", () => {
    expect(slidesToMount(1, 0)).toEqual([0]);
    expect(slidesToMount(2, 0)).toEqual([1, 0]);
    expect(slidesToMount(0, 0)).toEqual([]);
  });
  it("REQ-11012: pide la foto transformada a 640 px", () => {
    expect(ROTATOR_WIDTH).toBe(640);
  });
});

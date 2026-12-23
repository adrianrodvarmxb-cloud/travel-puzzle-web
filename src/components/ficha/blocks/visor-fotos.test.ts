import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GaleriaBlock } from "./GaleriaBlock";
import { TripGallerySlider, nextPhoto } from "@/components/trips/TripGallery";
import { galleryLayout } from "@/ficha/lib/gallery";

const fotos = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `https://img.example.com/${i}.jpg`, alt: null }));
const galeria = (n: number) => renderToStaticMarkup(createElement(GaleriaBlock, { layout: galleryLayout(fotos(n)), title: "Tour" }));

describe("REQ-10927: visor de fotos en la ficha única", () => {
  it("REQ-10927: cada foto es un botón y en celular se anuncia cuántas hay", () => {
    const h = galeria(7);
    expect(h.match(/data-foto="/g)).toHaveLength(5);
    expect(h).toContain("1 / 7");
    expect(galeria(1)).toContain('data-foto="0"');
    expect(galeria(1)).not.toContain("1 / 1");
  });
  it("REQ-10927: el visor recorre todas con flechas del teclado, con vuelta, y muestra «n / N»", () => {
    expect(nextPhoto(0, "ArrowLeft", 3)).toBe(2);
    expect(nextPhoto(2, "ArrowRight", 3)).toBe(0);
    expect(nextPhoto(1, "a", 3)).toBe(1);
    const h = renderToStaticMarkup(createElement(TripGallerySlider, { images: fotos(7).map((f) => ({ ...f, alt: "" })), title: "Tour", start: 5 }));
    expect(h).toContain("6 / 7");
  });
  it("REQ-10927: el nombre accesible de cada botón incluye lo que se lee en él (WCAG 2.5.3)", () => {
    const botones = [...galeria(23).matchAll(/<button[^>]*aria-label="([^"]*)"[^>]*>([\s\S]*?)<\/button>/g)];
    expect(botones).toHaveLength(5);
    for (const [, nombre, dentro] of botones) expect(nombre).toContain(dentro.replace(/<[^>]*>/g, ""));
    expect(botones[0][1]).toContain("1 / 23");
    expect(botones[4][1]).toContain("+18");
  });
});

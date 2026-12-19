import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExperienceCard } from "./ExperienceCard";
import { CardRail } from "./CardRail";
import { experienceCard } from "@/tours/lib/experience-card";

const card = experienceCard({
  key: "t1", href: "/tours/t1", title: "Visita gratuita a Montmartre", image: "https://img/m.jpg", city: "París", duration: "2 h 30 min",
  description: "Barrio de artistas.", formato: "pieza-libre", rating: 4.92, reviews: 934, provider: "París Paso a Paso Tours", price: { text: "Free tour", free: true },
}, "es");
const html = () => renderToStaticMarkup(createElement(ExperienceCard, { card }));

describe("ExperienceCard", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("REQ-520 REQ-523 REQ-524 REQ-525: el orden fijo — meta, título, descripción, precio y fila estrellas | proveedor", () => {
    const h = html();
    const order = ["card-meta", "<h3", "card-description", "card-price", "card-rating", "card-provider"].map((k) => h.indexOf(k));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(h).toContain("París · 2 h 30 min");
    expect(h).toContain("934 reseñas");
    expect(h).toContain("París Paso a Paso Tours");
  });

  // REQ-526 (parte de «★ Favorito») REEMPLAZADO por REQ-860 (PO, 6-11 22:36: «Quítalo» de encima de la foto; C5 de FREETOUR).
  it("REQ-860 REQ-526: sobre la foto solo va la categoría; «★ Favorito» ya no va encima de la foto", () => {
    const h = html();
    const photo = h.slice(h.indexOf("aspect-[4/3]"), h.indexOf("card-meta"));
    // REQ-11525: la píldora de categoría usa .xc-cat, definida en globals.css con las mismas utilidades.
    expect(photo).toContain('class="xc-cat"');
    expect(readFileSync("src/app/globals.css", "utf8")).toMatch(/\.xc-cat\s*\{[^}]*right-3 top-3/);
    expect(photo).toContain("Pieza libre");
    expect(photo.match(/data-testid="card-(favorite|category)"/g)).toEqual(['data-testid="card-category"']);
    expect(photo).not.toMatch(/Favorito|left-3 top-3|Free tour|reseñas|freetour|Recomendado|<svg/i);
    expect(h).not.toContain("de los viajeros");
  });

  it("REQ-860: «★ Favorito» va bajo la foto, en la fila de ciudad · duración y antes del título; sin él la tarjeta no cambia", () => {
    const h = html();
    const fav = h.indexOf('data-testid="card-favorite"');
    expect(fav).toBeGreaterThan(h.indexOf("card-meta"));
    expect(fav).toBeLessThan(h.indexOf("<h3"));
    expect(h.slice(fav, h.indexOf("<h3"))).toContain("Favorito");
    const plain = experienceCard({ key: "t2", href: "/tours/t2", title: "Otra", image: "https://img/o.jpg", city: "París", duration: "2 h", formato: "pieza-libre", rating: 4.5, reviews: 20, provider: "X", price: { text: "Free tour", free: true } }, "es");
    expect(renderToStaticMarkup(createElement(ExperienceCard, { card: plain }))).not.toContain("card-favorite");
  });

  it("REQ-520: sin Intl en el navegador (INC-001)", () => {
    vi.stubGlobal("Intl", undefined);
    expect(html()).toContain("Visita gratuita a Montmartre");
  });

  it("REQ-527: look and feel — esquinas de 20 px, foto 4:3 con zoom suave, insignias en píldora", () => {
    const h = html();
    expect(h).toContain("rounded-[20px]");
    expect(h).toContain("aspect-[4/3]");
    // REQ-11525: zoom e insignia en píldora viven en .xc-img y .xc-cat (globals.css).
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(h).toContain('class="xc-img"');
    expect(css).toMatch(/\.xc-img\s*\{[^}]*group-hover:scale-105/);
    expect(h).toContain('class="xc-cat"');
    expect(css).toMatch(/\.xc-cat\s*\{[^}]*rounded-full/);
  });

  it("REQ-527: carrusel — flechas en escritorio, 3 visibles en escritorio, 2 en tablet y la siguiente asomándose en celular", () => {
    const h = renderToStaticMarkup(createElement(CardRail, { label: "Los más elegidos", children: [createElement("div", { key: 1 }), createElement("div", { key: 2 })] }));
    expect(h).toContain('data-testid="rail-arrows"');
    expect(h).toContain("md:flex");
    expect(h).toContain("[&amp;&gt;*]:w-[84%]");
    expect(h).toContain("lg:[&amp;&gt;*]:w-[calc((100%-2.5rem)/3)]");
    expect(h).toContain("md:[&amp;&gt;*]:w-[calc((100%-1.25rem)/2)]");
    expect(h).toContain("snap-x");
  });

  it("REQ-1560: en los carruseles del inicio (showcase) el celular baja como máximo 480 px; /tours sigue igual", () => {
    const img = "/home/destinos/paris.webp";
    const c = { ...card, image: img };
    const show = renderToStaticMarkup(createElement(ExperienceCard, { card: c, look: "showcase" }));
    expect(show).toMatch(/<source media="\(max-width: 640px\)"/);
    const src = show.slice(show.indexOf("<source"), show.indexOf("/>", show.indexOf("<source")));
    expect(src).toContain("480w");
    expect(src).not.toContain("640w");
    const std = renderToStaticMarkup(createElement(ExperienceCard, { card: c }));
    expect(std).not.toContain("<source");
    expect(std).toContain("640w");
  });
});

describe("REQ-11525: tarjeta ligera (París y ciudades grandes por debajo del tope de 2 MB de Google)", () => {
  it("REQ-11525: las clases de la tarjeta pesan menos de 700 caracteres y la tarjeta menos de 1,800", () => {
    const h = html();
    const clases = (h.match(/class="[^"]*"/g) ?? []).join("").length;
    expect(clases).toBeLessThan(700);
    expect(h.length).toBeLessThan(1800);
  });
  it("REQ-11525: los estilos movidos viven en globals.css con @apply (mismo look)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    for (const c of ["xc-card-standard", "xc-card-showcase", "xc-img", "xc-cat", "xc-body"]) expect(css).toContain(`.${c}`);
    // REQ-11603 (PO 18-12, guía de marca): el brillo al pasar es la luz azul de marca #008DFF; sigue viviendo en globals.css.
    expect(css).toMatch(/\.xc-card-standard\s*\{[^}]*hover:shadow-\[0_24px_50px_-22px_rgba\(0,141,255,0\.65\)\]/);
    expect(css).toMatch(/\.xc-img\s*\{[^}]*group-hover:scale-105/);
  });
});

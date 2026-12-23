import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { FichaView } from "./FichaView";

describe("región principal de la ficha", () => {
  it("REQ-12252: la plantilla única pinta su contenido dentro de un solo <main>", () => {
    const html = renderToStaticMarkup(createElement(FichaView, { order: [], views: {} }));
    expect(html).toMatch(/^<main><article /);
    expect(html.match(/<main/g)).toHaveLength(1);
  });

  it("REQ-12252: la plantilla anterior de ficha también tiene un <main>", () => {
    const src = readFileSync("src/components/tours/one/TourDetailClient.tsx", "utf8");
    expect(src.match(/<main[\s>]/g)).toHaveLength(1);
    expect(src).toContain("</main>");
  });
});

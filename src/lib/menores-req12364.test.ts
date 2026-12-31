import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ariaMenores } from "@/i18n/lib/aria-menores-copy";
import { Breadcrumbs } from "@/components/destinations/Breadcrumbs";
import { ExperienceCard } from "@/components/tours/ExperienceCard";
import { normalizeProviderTitle } from "@/ficha/lib/title-normalize";
import { teArmamos } from "@/cart/lib/te-armamos";
import { contactCopy } from "@/contact/lib/copy";

const src = (f: string) => readFileSync(f, "utf8");
const IDIOMAS = ["es", "en", "pt", "fr", "de", "it"];

describe("REQ-12364 menores de accesibilidad y uso", () => {
  it("REQ-12364: la tarjeta se llama por su título y precio, no por todo su texto", () => {
    const card = { href: "/tours/x", title: "Torre Eiffel de noche", category: "Tour", image: null, price: { text: "Desde USD $105" }, description: "Larga descripción" };
    const h = renderToStaticMarkup(createElement(ExperienceCard, { card: card as never }));
    const ids = h.match(/aria-labelledby="([^"]+)"/)![1].split(" ");
    expect(ids).toHaveLength(2);
    for (const id of ids) expect(h).toContain(`id="${id}"`);
  });
  it("REQ-12364: migas, fotos y región de cookies con nombre en los 6 idiomas", () => {
    for (const l of IDIOMAS) {
      const a = ariaMenores(l);
      expect([a.migas, a.cookies, a.foto(2)].every(Boolean)).toBe(true);
    }
    expect(ariaMenores("es").cookies).toBe("Aviso de cookies");
    expect(renderToStaticMarkup(createElement(Breadcrumbs, { items: [{ name: "Inicio", href: "/" }] }))).toContain('aria-label="Migas de pan"');
    expect(src("src/components/legal/CookiesAviso.tsx")).not.toContain("aria-label={t.verPolitica}");
  });
  it("REQ-12364: botones de cookies y zoom del mapa con 44 px de toque", () => {
    expect(src("src/components/legal/CookiesAviso.tsx")).toContain("after:-inset-y-[7px]");
    expect(src("src/app/globals.css")).toMatch(/\.maplibregl-ctrl-group button \{ width: 44px; height: 44px; \}/);
  });
  it("REQ-12364: «Te armamos tu viaje» enlaza el mapa que menciona", () => {
    for (const l of IDIOMAS) expect(teArmamos(l, { mila: false, confirma: false }).mapLink).toBeTruthy();
    expect(src("src/components/cart/TeArmamosTuViaje.tsx")).toContain('href="/#mapa"');
  });
  it("REQ-12364: el horario de contacto dice su zona", () => {
    expect(contactCopy("es").hours.text).toContain("hora del centro de México");
    expect(contactCopy("en").hours.text).toContain("Mexico City time");
  });
  it("REQ-12364: la 404 tiene su propio título", () => {
    expect(src("src/app/not-found.tsx")).toContain("generateMetadata");
  });
  it("REQ-12364: un título cortado en «13 día» dice «13 días»", () => {
    expect(normalizeProviderTitle("China Gran Lujo: Beijing y más, 13 día")).toBe("China Gran Lujo: Beijing y más, 13 días");
    expect(normalizeProviderTitle("Excursión de 1 día")).toBe("Excursión de 1 día");
  });
});

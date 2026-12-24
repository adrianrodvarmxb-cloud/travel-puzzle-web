import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CompanionCarousel } from "@/components/companions/CompanionCarousel";

const cards = [{ category: "esim", type: "esim", title: "eSIM", chargedBy: "Airalo", chargedByLabel: "Airalo", action: { kind: "deeplink", label: "Ver", adapterId: "airalo", url: "https://airalo.com" } }] as never;
const render = (cityCode: string, country: string) => renderToStaticMarkup(createElement(CompanionCarousel, { cards, cityCode, country }));

describe("carrito", () => {
  it("REQ-12289: Cusco ofrece Holafly; Cuba no", () => {
    expect(render("cusco", "PE")).toContain("Holafly");
    expect(render("la-habana", "CU")).not.toContain("data-holafly");
  });
});

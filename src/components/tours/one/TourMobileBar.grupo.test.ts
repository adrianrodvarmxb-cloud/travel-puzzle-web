import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/language-context";
import type { Tour } from "@/types";
import { TourMobileBar } from "./TourMobileBar";

const tour = { title: "Traslado Ezeiza", price: 230, currency: "USD", rating: 0, reviewsNumber: 0 } as unknown as Tour;
const pintar = (cupo: number | null) =>
    renderToStaticMarkup(createElement(LanguageProvider, null, createElement(TourMobileBar, { tour, mode: "advisor", whatsapp: "5215500000000", cupo })));

describe("REQ-12334: la barra del celular dice que el precio es del grupo", () => {
    it("REQ-12334: con cupo dice «en total» y «De 1 a 7 personas»; sin cupo, nada de eso", () => {
        expect(pintar(7)).toContain("en total");
        expect(pintar(7)).toContain("De 1 a 7 personas");
        expect(pintar(null)).not.toContain("en total");
        expect(pintar(1)).toContain("Para 1 persona");
    });
});

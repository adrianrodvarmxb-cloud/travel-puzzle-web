import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { shouldReload } from "./chunk-reload";
import { Stepper } from "@/components/ui/Stepper";

const f = (p: string) => readFileSync(p, "utf8");

describe("Auditoría UX: despliegue, buscador, Reservar, cantidades y burbuja", () => {
  it("REQ-11934: solo un error de archivos faltantes recarga, y una vez por minuto", () => {
    expect(shouldReload({ name: "ChunkLoadError" }, null, 100_000)).toBe(true);
    expect(shouldReload({ message: "Failed to fetch dynamically imported module" }, "1000", 100_000)).toBe(true);
    expect(shouldReload({ name: "ChunkLoadError" }, "99000", 100_000)).toBe(false);
    expect(shouldReload({ name: "TypeError", message: "x is undefined" }, null, 100_000)).toBe(false);
    for (const p of ["src/app/tours/error.tsx", "src/app/error.tsx", "src/app/global-error.tsx"]) expect(f(p)).toContain("reloadOnChunkError(error)");
  });
  it("REQ-11936: el buscador del inicio usa las sugerencias con teclado, tras SEARCH_SUGGEST_ENABLED", () => {
    const hero = f("src/components/home/v2/HeroSearch.tsx");
    for (const s of ["useSearchSuggest(", "<SearchSuggestList", '{...s.inputProps}']) expect(hero).toContain(s);
    // REQ-11820 (main) movió el combobox y el teclado al hook compartido con /tours.
    for (const s of ["role: 'combobox'", "onKeyDown"]) expect(f("src/components/search/SearchSuggest.tsx")).toContain(s);
    expect(f("src/app/page.tsx")).toContain("suggest={isSearchSuggest(env.SEARCH_SUGGEST_ENABLED)}");
  });
  it("REQ-11937: Reservar tiene H1 y título propio", () => {
    expect(f("src/components/reserva/FlowStepper.tsx")).toMatch(/<h1[^>]*>\{s\.title\}<\/h1>/);
    expect(f("src/app/reservar/[slug]/page.tsx")).toContain("export async function generateMetadata");
  });
  it("REQ-11938: la cantidad se cambia con − y + y sigue siendo un campo con nombre", () => {
    const html = renderToStaticMarkup(createElement(Stepper, { label: "Adultos", name: "adultos", min: 1, max: 20, defaultValue: 2 }));
    expect(html).toContain('aria-label="Adultos −1"');
    expect(html).toContain('aria-label="Adultos +1"');
    expect(html).toMatch(/<input[^>]*type="number"[^>]*name="adultos"/);
    expect(f("src/components/ficha/panel/AddToTripForm.tsx")).toContain("<Stepper ");
    // En Reservar, main ya trae los − y + con Contador (REQ-11775).
    expect(f("src/components/reserva/TangolSteps.tsx")).toContain("<Contador ");
  });
  it("REQ-11939: con el menú abierto la burbuja se oculta y en celular es más chica", () => {
    const b = f("src/components/home/v2/WhatsAppBubble.tsx");
    expect(b).toContain("[body:has([data-menu-open])_&]:hidden");
    expect(b).toContain("h-11 w-11 rounded-full md:h-[60px] md:w-[60px]");
    expect(b).toContain("right-16 top-[10px]");
    expect(b).not.toContain("bottom-3");
    expect(f("src/components/layout/Navbar.tsx")).toContain('data-menu-open=""');
  });
});

it('REQ-11936: la portada no recorta las sugerencias ni las tapa la franja de abajo', () => {
  // Con la lista abierta (REQ-11820) la portada sube de capa y deja de recortar.
  expect(readFileSync('src/components/home/v2/HeroSearch.tsx', 'utf8')).toContain("${s.open ? 'z-10' : 'overflow-hidden'}");
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { es } from "@/lib/translations/es";
import { en } from "@/lib/translations/en";
import { pt } from "@/lib/translations/pt";
import { fr } from "@/lib/translations/fr";
import { de } from "@/lib/translations/de";
import { it as italiano } from "@/lib/translations/it";

const navbar = readFileSync("src/components/layout/Navbar.tsx", "utf8");
const movil = navbar.slice(navbar.indexOf("{/* Mobile Auth Buttons or User Menu */}"), navbar.indexOf("{/* Mobile Dashboard Links"));

describe("Menú del celular", () => {
  it("REQ-11926: «Entrar» va en texto claro sobre el menú oscuro", () => {
    expect(movil).toMatch(/ACCOUNT_ROUTES\.signIn[^\n]*\btext-white\b[^\n]*nav\.signin/) /* REQ-11982: un solo control, sin <Button> */;
  });

  it("REQ-11935: cierra con Escape, devuelve el foco y declara su estado", () => {
    expect(navbar).toMatch(/e\.key !== "Escape"/);
    expect(navbar).toContain("menuButton.current?.focus()");
    expect(navbar).toContain("aria-expanded={mobileMenuOpen}");
    expect(navbar).not.toContain('aria-label="Toggle menu"');
  });

  it("REQ-11935: el nombre del botón existe en los 6 idiomas", () => {
    for (const d of [es, en, pt, fr, de, italiano]) expect((d as Record<string, string>)["nav.menu"]).toBeTruthy();
  });
});

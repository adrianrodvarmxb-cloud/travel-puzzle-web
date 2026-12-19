import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { footerPageLinks, sitePagesFromEnv, flaggedSmokePages, wranglerVars, PAGE_FLAGS } from "./pages";

import { expandirWrangler } from "@/site/lib/banderas";
describe("páginas institucionales tras bandera", () => {
  it("REQ-240: solo \"true\" exacto enciende una página; ausente, vacío o \"TRUE\" la dejan apagada", () => {
    expect(sitePagesFromEnv({}).nosotros).toBe(false);
    expect(sitePagesFromEnv({ NOSOTROS_ENABLED: "TRUE" }).nosotros).toBe(false);
    expect(sitePagesFromEnv({ NOSOTROS_ENABLED: "1" }).nosotros).toBe(false);
    expect(sitePagesFromEnv({ NOSOTROS_ENABLED: "true" }).nosotros).toBe(true);
  });

  // REQ-982: BLOG_ENABLED se enciende por el gate «Publica solo cada día»; las demás páginas siguen en "false".
  // REQ-3382: Asesores se enciende el 12 nov 2026 (PO: «el buzon info ya funciona», REQ-1320).
  it("REQ-240 + REQ-982 + REQ-1401 + REQ-3382: wrangler.jsonc enciende Nosotros, Contacto, Blog y Asesores; las demás páginas siguen apagadas", () => {
    const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));
    const on = new Set(["NOSOTROS_ENABLED", "CONTACTO_ENABLED", "BLOG_ENABLED", "EXPERTOS_ENABLED"]);
    for (const flag of Object.values(PAGE_FLAGS)) expect(vars[flag], flag).toBe(on.has(flag) ? "true" : "false");
  });

  it("REQ-241: el pie no enlaza páginas apagadas; encendida, «Nosotros» aparece con su ruta", () => {
    expect(footerPageLinks(sitePagesFromEnv({}), "es")).toEqual([]);
    expect(footerPageLinks(sitePagesFromEnv({ NOSOTROS_ENABLED: "true" }), "es")).toEqual([{ href: "/nosotros", label: "Nosotros" }]);
    expect(footerPageLinks(sitePagesFromEnv({ NOSOTROS_ENABLED: "true" }), "en")).toEqual([{ href: "/nosotros", label: "About us" }]);
  });

  it("REQ-241: el menú principal no agrega páginas institucionales (van en el pie, D3)", () => {
    const navbar = readFileSync("src/components/layout/Navbar.tsx", "utf8");
    expect(navbar).not.toMatch(/\/nosotros|\/contacto|\/blog|\/asesores/);
  });

  it("REQ-242: la prueba de humo agrega la página solo si su bandera está encendida (env manda sobre wrangler)", () => {
    const flagged = { NOSOTROS_ENABLED: ["/nosotros"] };
    expect(flaggedSmokePages(flagged, { NOSOTROS_ENABLED: "false" }, {})).toEqual([]);
    expect(flaggedSmokePages(flagged, { NOSOTROS_ENABLED: "true" }, {})).toEqual(["/nosotros"]);
    expect(flaggedSmokePages(flagged, { NOSOTROS_ENABLED: "false" }, { NOSOTROS_ENABLED: "true" })).toEqual(["/nosotros"]);
    // "A+B": las dos banderas (el blog solo tiene páginas con un borrador visible en preview).
    const both = { "BLOG_ENABLED+BLOG_SHOW_DRAFTS": ["/blog"] };
    expect(flaggedSmokePages(both, { BLOG_ENABLED: "true" }, {})).toEqual([]);
    expect(flaggedSmokePages(both, { BLOG_ENABLED: "true", BLOG_SHOW_DRAFTS: "true" }, {})).toEqual(["/blog"]);
  });

  it("REQ-10959: una bandera en \"preview\" suma sus páginas solo cuando el humo corre contra un host de preview; en producción no", () => {
    const flagged = { BOOKING_FLOW_UNICO_ENABLED: ["/reservar/tour-ejemplo"] };
    expect(flaggedSmokePages(flagged, { BOOKING_FLOW_UNICO_ENABLED: "preview" }, {})).toEqual([]);
    expect(flaggedSmokePages(flagged, { BOOKING_FLOW_UNICO_ENABLED: "preview" }, {}, { previewHost: false })).toEqual([]);
    expect(flaggedSmokePages(flagged, { BOOKING_FLOW_UNICO_ENABLED: "preview" }, {}, { previewHost: true })).toEqual(["/reservar/tour-ejemplo"]);
    expect(flaggedSmokePages(flagged, { BOOKING_FLOW_UNICO_ENABLED: "false" }, {}, { previewHost: true })).toEqual([]);
    expect(flaggedSmokePages(flagged, { BOOKING_FLOW_UNICO_ENABLED: "true" }, {}, { previewHost: false })).toEqual(["/reservar/tour-ejemplo"]);
  });

  it("REQ-10959: tests/smoke/pages.json declara la página de reserva de un tour de Tangol bajo BOOKING_FLOW_UNICO_ENABLED y no en las fijas", () => {
    const cfg = JSON.parse(readFileSync("tests/smoke/pages.json", "utf8")) as { fixed: string[]; flagged: Record<string, string[]> };
    expect(cfg.fixed.some((p) => p.startsWith("/reservar/"))).toBe(false);
    expect(cfg.flagged.BOOKING_FLOW_UNICO_ENABLED).toContain("/reservar/minitrekking-glaciar-perito-moreno");
    // REQ-10962: el paso «tus datos» también se carga en el humo (sin fecha cae a «elegir fecha», nunca a un cobro).
    expect(cfg.flagged.BOOKING_FLOW_UNICO_ENABLED).toContain("/reservar/minitrekking-glaciar-perito-moreno?paso=details");
  });

  it("REQ-242: tests/smoke/pages.json declara /nosotros bajo su bandera y no en las fijas", () => {
    const cfg = JSON.parse(readFileSync("tests/smoke/pages.json", "utf8")) as { fixed: string[]; flagged: Record<string, string[]> };
    expect(cfg.fixed).not.toContain("/nosotros");
    expect(cfg.flagged.NOSOTROS_ENABLED).toContain("/nosotros");
  });
});

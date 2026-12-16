import { describe, expect, it } from "vitest";
import { armarTablero, contarEstados, esDePago, leerBanderas } from "./tablero-en-vivo";

describe("tablero en vivo", () => {
  it("REQ-11144: lee banderas de wrangler.jsonc, incluidos comentarios al final", () => {
    const w = `{\n "vars": {\n  "CART_ADD_ENABLED": "false",\n  "BOOKING_FLOW_UNICO_ENABLED": "preview", // nota\n  "PROVEEDORES_BORRADORES_MODO": "manual",\n  "OTRA": "x"\n }\n}`;
    expect(leerBanderas(w)).toEqual([
      { nombre: "CART_ADD_ENABLED", valor: "false" },
      { nombre: "BOOKING_FLOW_UNICO_ENABLED", valor: "preview" },
      { nombre: "PROVEEDORES_BORRADORES_MODO", valor: "manual" },
    ]);
  });

  it("REQ-11144: cuenta estados por la última celda y no confunde NO CUMPLIDO con CUMPLIDO", () => {
    const r = "| ID | a | b | Estado |\n|---|---|---|---|\n| REQ-001 | x | y | CUMPLIDO (PR #1) |\n| REQ-002 | x | y | NO CUMPLIDO |\n| REQ-003 | x | y | EN CURSO |\n| REQ-004 | x | y | REEMPLAZADO por REQ-005 |";
    expect(contarEstados(r)).toEqual({ TOTAL: 4, CUMPLIDO: 1, "NO CUMPLIDO": 1, "EN CURSO": 1, REEMPLAZADO: 1 });
  });

  it("REQ-11144: detecta PR de pago por el título", () => {
    expect(esDePago("feat(tangol): REQ-10566 reserva automática")).toBe(true);
    expect(esDePago("fix(seo): sitemap")).toBe(false);
  });

  it("REQ-11144: el tablero dice si un cliente puede pagar y lista lo apagado", () => {
    const md = armarTablero({
      ahora: "2026-12-07T02:30:00Z",
      banderas: [{ nombre: "BOOKING_FLOW_UNICO_ENABLED", valor: "preview" }, { nombre: "CART_ADD_ENABLED", valor: "false" }, { nombre: "STRIPE_ENABLED", valor: "true" }],
      estados: { TOTAL: 10, CUMPLIDO: 6, REEMPLAZADO: 2 },
      abiertos: [{ number: 981, title: "feat: header [OK visual del PO]", updated_at: "2026-12-06T22:03:12Z", html_url: "u" }],
      fusionados24h: [{ number: 987, title: "feat(tangol): reserva", updated_at: "x", merged_at: "2026-12-07T01:13:27Z", html_url: "u" }],
      pushes: [{ rama: "main", fecha: "2026-12-07T02:12:10Z" }],
      fallando: [],
    });
    expect(md).toContain("🟡 preview");
    expect(md).toContain("Último movimiento: **06-dic, 20:12** (cambio subido a `main`)");
    expect(md).toContain("🔴 false");
    expect(md).toContain("**75 %** cumplido (6 de 8");
    expect(md).toContain("## 5. Esperan tu OK visual (1)");
    expect(md).toContain("PR de pago fusionados en 24 h (1)");
    expect(md).not.toContain("| `STRIPE_ENABLED` | true |");
  });
});

describe("tablero en vivo con los valores de Mila del carrito (REQ-11429)", () => {
  it("REQ-11429: «mila» y «mila-preview» cuentan como carrito encendido, no como apagada", () => {
    const md = armarTablero({
      ahora: "2026-12-14T00:00:00Z",
      banderas: [{ nombre: "CART_ADD_ENABLED", valor: "mila-preview" }],
      estados: { TOTAL: 1, CUMPLIDO: 1 }, abiertos: [], fusionados24h: [], pushes: [], fallando: [],
    });
    expect(md).toContain("🟢 mila-preview");
    expect(md).not.toContain("🔴 mila-preview");
  });
});

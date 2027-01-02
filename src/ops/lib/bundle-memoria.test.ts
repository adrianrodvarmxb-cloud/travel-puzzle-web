import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compactarCodigo } from "./bundle-memoria";

const ejecutar = (codigo: string) => new Function(`return (${codigo})`)();
const ancho = /[^\u0000-\u00ff]/;

describe("REQ-12545: el código publicado no lleva caracteres de 2 bytes", () => {
  it.each([
    ["cadena", '"Precio 10 € — “ya” 🎉"'],
    ["regex literal", '/^[—€]+$/.test("€—")'],
    ["regex con bandera u", '/🎉{2}/u.test("🎉🎉")'],
    ["plantilla", "`a—${1}€`"],
    ["identificador", "(() => { const ŝ = 1; return ŝ })()"],
    ["String.raw que alimenta RegExp", 'new RegExp(String.raw`^(?:€|\\$)\\d$`).test("€5")'],
    ["carácter con barra delante", '"a\\€b"'],
    ["barra escapada delante", '"a\\\\€b"'],
    ["comentario", "1 /* — */ + 1"],
  ])("REQ-12545: %s conserva su valor", (_caso, codigo) => {
    const salida = compactarCodigo(codigo);
    expect(salida).not.toMatch(ancho);
    expect(ejecutar(salida)).toEqual(ejecutar(codigo));
  });

  it("REQ-12545: los acentos del español (hasta U+00FF) no se tocan", () => {
    expect(compactarCodigo('"¿Cómo? Año"')).toBe('"¿Cómo? Año"');
  });
});

describe("REQ-12545: todo empaquetado de wrangler pasa por la compactación", () => {
  const config = readFileSync("wrangler.jsonc", "utf8");
  it("REQ-12545: corre antes de dev, upload y deploy, y el paquete se minifica", () => {
    expect(config).toContain('"build": { "command": "npx tsx src/scripts/empaquetar-worker.ts" }');
    expect(config).toContain('"minify": true');
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compactarCodigo, revisarPaquete, TOPE_CARACTERES } from "./bundle-memoria";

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

describe("REQ-12545: candado para que el código no vuelva a crecer", () => {
  it("REQ-12545: un paquete normal pasa", () => {
    expect(revisarPaquete("const a = 'año'")).toEqual([]);
  });

  it("REQ-12545: detiene un carácter de 2 bytes y un paquete sobre el tope", () => {
    expect(revisarPaquete("const a = '€'")[0]).toContain("1 caracteres de 2 bytes");
    expect(revisarPaquete("a".repeat(TOPE_CARACTERES + 1))[0]).toContain("tope");
  });

  it.each(["deploy-cloudflare", "prueba-humo"])("REQ-12545: %s.yml revisa el paquete después de construir", (wf) => {
    const yml = readFileSync(`.github/workflows/${wf}.yml`, "utf8");
    expect(yml.indexOf("src/scripts/revisar-paquete.ts")).toBeGreaterThan(yml.indexOf("opennextjs-cloudflare build"));
  });

  it("REQ-12545, REQ-12236: el candado arma el paquete sin subirlo", () => {
    const script = readFileSync("src/scripts/revisar-paquete.ts", "utf8");
    expect(script.match(/"wrangler"[^\]]*/g)).toEqual(['"wrangler", "deploy", "--dry-run", "--outdir", dir']);
  });
});

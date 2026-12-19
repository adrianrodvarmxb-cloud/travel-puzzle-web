// npx vitest run src/site/lib/banderas.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { conBanderas, consolidarFlags, leerFlags } from "./banderas";
import { wranglerVars } from "./pages";

import { expandirWrangler, leerBanderaWrangler, ponerBanderaWrangler } from "@/site/lib/banderas";
describe("REQ-11662: FLAGS rellena banderas sin cambiar las que ya existen", () => {
  it("REQ-11662: la variable vieja manda sobre FLAGS", () => {
    const env = { FLAGS: '{"CART_ADD_ENABLED":"true","X_ON":"true"}', CART_ADD_ENABLED: "mila-preview" };
    expect(conBanderas(env)).toMatchObject({ CART_ADD_ENABLED: "mila-preview", X_ON: "true" });
  });
  it("REQ-11662: una vieja con texto vacío también manda", () => {
    expect(conBanderas({ FLAGS: '{"A_ENABLED":"true"}', A_ENABLED: "" }).A_ENABLED).toBe("");
  });
  it("REQ-11662: sin FLAGS o con FLAGS malo devuelve el mismo env", () => {
    const sin = { A_ENABLED: "true" };
    expect(conBanderas(sin)).toBe(sin);
    const malo = { FLAGS: "{no json" };
    expect(conBanderas(malo)).toBe(malo);
    expect(conBanderas({ FLAGS: "[1]" })).toEqual({ FLAGS: "[1]" });
  });
  it("REQ-11662: solo acepta nombres de bandera y valores simples; booleanos y números pasan a texto", () => {
    expect(leerFlags('{"CRON_SECRET":"x","SITE_URL":"y","A_ENABLED":true,"B_ON":1,"C_MODO":{"a":1},"a_on":"x"}')).toEqual({ A_ENABLED: "true", B_ON: "1" });
  });
  it("REQ-11662: conserva los bindings del env (D1, KV) en la copia", () => {
    const DB = { prepare() {} };
    expect(conBanderas({ DB, FLAGS: '{"A_ENABLED":"true"}' }).DB).toBe(DB);
  });
});

describe("REQ-11663: consolidar las banderas actuales de wrangler no cambia ningún valor", () => {
  const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));
  it("REQ-11663: sin las viejas, FLAGS devuelve exactamente cada bandera con su valor", () => {
    const flags = consolidarFlags(vars);
    const banderas = Object.entries(vars).filter(([k]) => /(_ENABLED|_ON|_MODO)$/.test(k));
    expect(banderas.length).toBeGreaterThan(70);
    const env = conBanderas({ FLAGS: flags, SITE_URL: vars.SITE_URL }) as Record<string, string>;
    for (const [k, v] of banderas) expect(env[k], k).toBe(v);
  });
});

describe("REQ-11662: el Worker aplica FLAGS en sus tres entradas", () => {
  it("REQ-11662: fetch, email y scheduled pasan por conBanderas", () => {
    const w = readFileSync("worker.ts", "utf8");
    expect(w.match(/conBanderas\(rawEnv\)/g)).toHaveLength(3);
    expect(w).not.toMatch(/handler\.fetch\([^)]*rawEnv/);
  });
});

describe("REQ-11663: wrangler.jsonc real", () => {
  const texto = readFileSync("wrangler.jsonc", "utf8");
  it("REQ-11663: las banderas viven solo en FLAGS y wranglerVars las ve todas", () => {
    expect(texto.match(/"[A-Z0-9_]+(_ENABLED|_ON|_MODO)":/g) ?? []).toHaveLength(0);
    const vars = wranglerVars(texto);
    expect(vars.CART_ADD_ENABLED).toBe("mila-preview");
    expect(Object.keys(vars).filter((k) => /(_ENABLED|_ON|_MODO)$/.test(k)).length).toBeGreaterThan(75);
  });
  it("REQ-11663: el Worker queda con menos de 100 variables de texto", () => {
    const sinComentarios = texto.replace(/^\s*\/\/.*$/gm, "");
    const bloque = sinComentarios.slice(sinComentarios.indexOf('"vars"'), sinComentarios.indexOf('"triggers"'));
    expect((bloque.match(/^\s*"[A-Z][A-Z0-9_]*":/gm) ?? []).length).toBeLessThan(100);
  });
});

describe("REQ-11684: leer y poner una bandera en el texto de wrangler.jsonc", () => {
  const base = '{\n  "vars": {\n    "FLAGS": "{\\"BLOG_ENABLED\\":\\"false\\",\\"RAW_ARCHIVE_ENABLED\\":\\"true\\"}",\n    "SITE_URL": "https://x"\n  }\n}\n';
  it("REQ-11684: lee una bandera de FLAGS y una variable suelta; la suelta manda", () => {
    expect(leerBanderaWrangler(base, "RAW_ARCHIVE_ENABLED")).toBe("true");
    expect(leerBanderaWrangler(base, "SITE_URL")).toBe("https://x");
    expect(leerBanderaWrangler(base, "NO_EXISTE_ENABLED")).toBeUndefined();
    const conSuelta = base.replace('"SITE_URL"', '"BLOG_ENABLED": "true",\n    "SITE_URL"');
    expect(leerBanderaWrangler(conSuelta, "BLOG_ENABLED")).toBe("true");
  });
  it("REQ-11684: poner cambia solo esa bandera dentro de FLAGS y deja el resto del archivo igual", () => {
    const nuevo = ponerBanderaWrangler(base, "BLOG_ENABLED", "true");
    expect(leerBanderaWrangler(nuevo, "BLOG_ENABLED")).toBe("true");
    expect(leerBanderaWrangler(nuevo, "RAW_ARCHIVE_ENABLED")).toBe("true");
    expect(nuevo.replace(/"FLAGS": "(?:[^"\\]|\\.)*"/, "")).toBe(base.replace(/"FLAGS": "(?:[^"\\]|\\.)*"/, ""));
    expect(JSON.parse(JSON.parse(nuevo.match(/"FLAGS": ("(?:[^"\\]|\\.)*")/)![1]))).toEqual({ BLOG_ENABLED: "true", RAW_ARCHIVE_ENABLED: "true" });
  });
  it("REQ-11684: poner sobre una variable suelta la cambia a ella; un nombre que no es bandera ni existe falla", () => {
    const conSuelta = base.replace('"SITE_URL"', '"BLOG_ENABLED": "false",\n    "SITE_URL"');
    expect(leerBanderaWrangler(ponerBanderaWrangler(conSuelta, "BLOG_ENABLED", "true"), "BLOG_ENABLED")).toBe("true");
    expect(() => ponerBanderaWrangler(base, "SITE_URL_X", "y")).toThrow();
  });
  it("REQ-11684: con el wrangler.jsonc real lee las mismas banderas que wranglerVars", () => {
    const real = readFileSync("wrangler.jsonc", "utf8");
    expect(leerBanderaWrangler(real, "BLOG_ENABLED")).toBe(wranglerVars(real).BLOG_ENABLED);
    expect(leerBanderaWrangler(real, "RAW_ARCHIVE_ENABLED")).toBe("true");
  });
});

// REQ-11684: ningún workflow lee o cambia una bandera de FLAGS buscando su texto suelto en wrangler.jsonc.
// Tras REQ-11663 las banderas viven escapadas dentro de la variable JSON FLAGS (`\"BLOG_ENABLED\":\"true\"`), así que un
// `grep '"BLOG_ENABLED": "true"' wrangler.jsonc` ya no las encuentra: blog-diario fallaba y la copia exacta quedaba apagada.
// npx vitest run src/ops/banderas-workflows.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { leerFlags, FLAGS_VAR } from "@/site/lib/banderas";

const wrangler = readFileSync("wrangler.jsonc", "utf8");
const flags = Object.keys(leerFlags(JSON.parse(wrangler.match(new RegExp(`"${FLAGS_VAR}":\\s*("(?:[^"\\\\]|\\\\.)*")`))![1])));
const workflows = readdirSync(".github/workflows").filter((f) => f.endsWith(".yml"));

describe("REQ-11684: los workflows leen las banderas a través de FLAGS", () => {
  it("REQ-11684: ninguna línea de un workflow busca o reemplaza una bandera de FLAGS como texto de wrangler.jsonc", () => {
    const malas: string[] = [];
    for (const f of workflows) {
      readFileSync(`.github/workflows/${f}`, "utf8").split("\n").forEach((l, i) => {
        if (/^\s*#/.test(l) || !/wrangler\.jsonc/.test(l) || !/\b(grep|sed|awk|jq)\b/.test(l)) return;
        const b = flags.find((n) => l.includes(`"${n}"`));
        if (b) malas.push(`${f}:${i + 1} (${b})`);
      });
    }
    expect(malas).toEqual([]);
  });
  it("REQ-11684: blog-diario enciende y comprueba BLOG_ENABLED con bandera-wrangler.ts", () => {
    const y = readFileSync(".github/workflows/blog-diario.yml", "utf8");
    expect(y).toMatch(/bandera-wrangler\.ts poner BLOG_ENABLED true/);
    expect(y).toMatch(/bandera-wrangler\.ts leer BLOG_ENABLED\)" = "true"/);
  });
  it("REQ-11684: importar-viajes y respaldo-crudo leen RAW_ARCHIVE_ENABLED con bandera-wrangler.ts", () => {
    for (const f of ["importar-viajes.yml", "respaldo-crudo.yml"]) {
      expect(readFileSync(`.github/workflows/${f}`, "utf8")).toMatch(/bandera-wrangler\.ts leer RAW_ARCHIVE_ENABLED\)" = "true"/);
    }
  });
});

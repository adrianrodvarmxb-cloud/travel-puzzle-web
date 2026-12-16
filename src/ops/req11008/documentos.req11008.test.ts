// REQ-11008 (lote 01): folios cuyo entregable es un documento del repo. npx vitest run src/ops/req11008/documentos.req11008-l01.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const rows = readFileSync("docs/requisitos.md", "utf8").split("\n").filter((l) => /^\| REQ-\d+ /.test(l));
const fila = (id: string) => rows.filter((l) => l.startsWith(`| ${id} `));

// REQ-1674
describe("REQ-1674: los folios del frente de proveedores se renumeraron con alias, sin tocar los de main", () => {
  it("REQ-1674: cada «antes REQ-…, proveedores» tiene folio nuevo distinto y único, y el folio viejo sigue siendo de main", () => {
    const alias = rows.map((l) => l.match(/^\| (REQ-\d+) \| [^|]+ \| \(antes (REQ-\d+), proveedores\)/)).filter((m): m is RegExpMatchArray => !!m);
    expect(alias.map((m) => m[2]).sort()).toEqual(["REQ-1572", "REQ-1573", "REQ-1574", "REQ-1575", "REQ-1576", "REQ-1577", "REQ-1578", "REQ-1579"]);
    for (const [, nuevo, viejo] of alias) {
      expect(nuevo).not.toBe(viejo);
      expect(fila(nuevo)).toHaveLength(1);
      for (const l of fila(viejo)) expect(l).not.toMatch(/\(antes REQ-\d+, proveedores\)/);
    }
    expect(fila("REQ-1578")[0]).toMatch(/pin propio/); // el de main (mapa) no cambió
  });
});

// REQ-1534
describe("REQ-1534: plan de cuentas de cliente opcionales con sus gates firmados", () => {
  it("REQ-1534: docs/gates-cuentas-cliente-2026-11.md tiene los gates A–D firmados por el PO (sin cuenta sigue igual; «Mis reservas» por correo)", () => {
    const doc = readFileSync("docs/gates-cuentas-cliente-2026-11.md", "utf8");
    expect(doc).toMatch(/## Firmados por el PO/);
    for (const g of ["A", "B", "C", "D"]) expect(doc).toMatch(new RegExp(`- \\*\\*${g}\\*\\* `));
    expect(doc).toMatch(/reservan sin cuenta; la cuenta es opcional/);
    expect(doc).toMatch(/Mis reservas: todo lo hecho con ese correo/);
  });
});

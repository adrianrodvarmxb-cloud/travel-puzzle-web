// REQ-11742: conector público (MCP) para ChatGPT y Claude. npx vitest run src/agente/lib/mcp.test.ts
import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { responderMcp, proveedoresConector, paginasConCosto, HERRAMIENTAS, VERSIONES, type McpDeps } from "./mcp";
import type { AtraccionPagina } from "@/destinations/lib/atracciones";
import type { ResultadoAgente } from "../buscar";
import type { DetalleAgente } from "./detalle";

const resultado: ResultadoAgente = {
  slug: "glaciar", titulo: "Glaciar Perito Moreno", resumen: "Con guía", lugares: "Argentina", ciudades: ["El Calafate"], tipo: "tour",
  proveedor: "agencia:secreto", precio: "MXN $1,817 por persona", duracionDias: 1, proximasFechas: ["2027-01-10"],
  enlace: "https://travelpuzzle.com.mx/destinos/ar/el-calafate/glaciar#solicitar",
};
const detalle = {
  slug: "glaciar", codigo: "TP-43", titulo: "Glaciar Perito Moreno", proveedor: "agencia:secreto", lugar: "El Calafate, Argentina", resumen: "Con guía", horarios: null, duracion: "8 h",
  idiomas: ["Español"], precio: { monto: 1817, moneda: "MXN", por: "person" }, precioTexto: "MXN $1,817 por persona", cancelacion: "24 h", puntoEncuentro: null,
  incluye: ["Guía"], noIncluye: ["Comida"], queLlevar: [], requisitos: [], itinerario: [], opciones: [{ id: "interno-1", nombre: "Con navegación", precio: null }], operador: "Tangol Tours",
  reserva: { modo: "request", enlace: "x" }, fotos: [{ url: "https://x/y.jpg", alt: null }], enlace: resultado.enlace, texto: "Precio (dalo así al cliente): …",
} as DetalleAgente;
const deps = (o: Partial<McpDeps> = {}): McpDeps => ({ buscar: vi.fn(async () => [resultado]), detalle: vi.fn(async () => detalle), paginas: vi.fn(async () => []), ...o });
const pide = (method: string, params?: unknown, d = deps(), version: string | null = null) => responderMcp(JSON.stringify({ jsonrpc: "2.0", id: 7, method, params }), version, d);
const llama = (name: string, args: unknown, d = deps()) => pide("tools/call", { name, arguments: args }, d);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const r = (x: { body: unknown }) => (x.body as any).result;

describe("REQ-11742: protocolo", () => {
  it("REQ-11742: initialize acepta las versiones conocidas y ofrece la más nueva si no conoce la pedida", async () => {
    for (const v of VERSIONES) expect(r(await pide("initialize", { protocolVersion: v })).protocolVersion).toBe(v);
    const x = r(await pide("initialize", { protocolVersion: "1900-01-01" }));
    expect(x).toMatchObject({ protocolVersion: VERSIONES[0], capabilities: { tools: {} }, serverInfo: { name: "travel-puzzle" } });
  });
  it("REQ-11742: ping responde y una notificación recibe 202 sin cuerpo", async () => {
    expect(await pide("ping")).toEqual({ status: 200, body: { jsonrpc: "2.0", id: 7, result: {} } });
    expect(await responderMcp('{"jsonrpc":"2.0","method":"notifications/initialized"}', null, deps())).toEqual({ status: 202, body: null });
  });
  it("REQ-11742: JSON roto, lote, texto enorme, versión y método desconocidos dan error, nunca una excepción", async () => {
    expect((await responderMcp("{", null, deps())).body).toMatchObject({ id: null, error: { code: -32700 } });
    expect((await responderMcp("[]", null, deps()))).toMatchObject({ status: 400, body: { error: { code: -32600 } } });
    expect((await responderMcp("x".repeat(20_001), null, deps())).status).toBe(413);
    expect((await pide("resources/list")).body).toMatchObject({ id: 7, error: { code: -32601 } });
    expect(await pide("tools/list", {}, deps(), "2026-07-28")).toMatchObject({ status: 400, body: { error: { code: -32600 } } });
    expect((await llama("reservar", {})).body).toMatchObject({ error: { code: -32602 } });
    expect((await pide("tools/call", null)).body).toMatchObject({ error: { code: -32602 } });
  });
  it("REQ-12476: (REQ-11742) las dos herramientas son de solo lectura, con título, descripción y esquema (requisito de los directorios)", async () => {
    const { tools } = r(await pide("tools/list", undefined, deps(), "2025-06-18"));
    expect(tools.map((t: { name: string }) => t.name)).toEqual(["buscar_tours", "ver_tour"]);
    expect(tools).toHaveLength(HERRAMIENTAS.length);
    for (const t of tools) {
      expect(t.title.length).toBeGreaterThan(3);
      expect(t.annotations.title).toBe(t.title); // REQ-12476
      expect(t.annotations).toEqual({ title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
      expect(t.inputSchema).toMatchObject({ type: "object", additionalProperties: false });
      expect(t.description).not.toMatch(/gratis|free/i);
    }
    expect(tools[0].inputSchema.required).toEqual(["consulta"]);
  });
});

describe("REQ-11742: buscar y ver un tour con costo, con enlace a la ficha", () => {
  it("REQ-11742: la búsqueda da título, precio y enlace medible a la ficha, sin el proveedor interno", async () => {
    const d = deps();
    const x = r(await llama("buscar_tours", { consulta: "  glaciar en Argentina " }, d));
    expect(d.buscar).toHaveBeenCalledWith("glaciar en Argentina");
    expect(x.structuredContent.resultados[0]).toMatchObject({ slug: "glaciar", precio: "MXN $1,817 por persona",
      enlace: "https://travelpuzzle.com.mx/destinos/ar/el-calafate/glaciar?utm_source=asistente-ia&utm_medium=conector" });
    expect(JSON.parse(x.content[0].text)).toEqual(x.structuredContent);
    expect(JSON.stringify(x)).not.toContain("secreto");
  });
  it("REQ-11742: la ficha trae lo que decide la compra, sin proveedor interno, identificadores ni instrucciones de Mila", async () => {
    const f = r(await llama("ver_tour", { slug: "glaciar" })).structuredContent;
    expect(f).toMatchObject({ titulo: "Glaciar Perito Moreno", precio: "MXN $1,817 por persona", cancelacion: "24 h", incluye: ["Guía"], operador: "Tangol Tours", opciones: [{ nombre: "Con navegación", precio: null }] });
    expect(f.enlace).toContain("utm_source=asistente-ia");
    expect(JSON.stringify(f)).not.toMatch(/secreto|interno-1|dalo así/);
  });
  it("REQ-11742: sin resultados, sin ficha, datos inválidos o base caída: mensaje claro que el asistente puede usar", async () => {
    expect(r(await llama("buscar_tours", { consulta: "xyz" }, deps({ buscar: async () => [] }))).structuredContent).toMatchObject({ resultados: [], nota: expect.stringContaining("https://travelpuzzle.com.mx/tours") });
    expect(r(await llama("ver_tour", { slug: "no" }, deps({ detalle: async () => null })))).toMatchObject({ isError: true });
    const d = deps();
    for (const mal of [{}, { consulta: "" }, { consulta: "a".repeat(201) }, { consulta: "x", otro: 1 }, null]) expect(r(await llama("buscar_tours", mal, d))).toMatchObject({ isError: true });
    expect(d.buscar).not.toHaveBeenCalled();
    const caida = r(await llama("buscar_tours", { consulta: "lima" }, deps({ buscar: async () => { throw new Error("D1_ERROR secreto"); } })));
    expect(caida.isError).toBe(true);
    expect(JSON.stringify(caida)).not.toContain("D1_ERROR");
  });
});

describe("REQ-11742: textos y páginas de atracciones", () => {
  it("REQ-11742, REQ-11250: ningún texto dice «gratis» ni «gratuito»; el slug y el enlace no cambian", async () => {
    const d = deps({
      buscar: async () => [{ ...resultado, slug: "museo-gratis", titulo: "Museo con entrada GRATUITA", enlace: "https://travelpuzzle.com.mx/destinos/ar/x/museo-gratis#solicitar" }],
      detalle: async () => ({ ...detalle, cancelacion: "Cancelación gratis hasta 48 h", incluye: ["Traslado gratuito", "Copa gratuitamente"], itinerario: [{ dia: 1, titulo: "Museo gratis", texto: "Tarde libre" }] }),
    });
    const b = r(await llama("buscar_tours", { consulta: "museo" }, d)).structuredContent.resultados[0];
    expect(b).toMatchObject({ slug: "museo-gratis", titulo: "Museo con entrada sin costo" });
    expect(b.enlace).toContain("/museo-gratis?");
    const f = r(await llama("ver_tour", { slug: "x" }, d)).structuredContent;
    expect(f).toMatchObject({ cancelacion: "Cancelación sin costo hasta 48 h", incluye: ["Traslado sin costo", "Copa sin costo"], itinerario: [{ dia: 1, titulo: "Museo sin costo", texto: "Tarde libre" }] });
  });
  it("REQ-11742: el título de un free tour dice «Free tour», no «sin costo»", async () => {
    const d = deps({ buscar: async () => [{ ...resultado, titulo: "Visita guiada gratuita por Lisboa" }] });
    expect(r(await llama("buscar_tours", { consulta: "lisboa" }, d)).structuredContent.resultados[0].titulo).toBe("Free tour por Lisboa");
  });
  it("REQ-11742: la búsqueda agrega las páginas de atracciones y actividades con su enlace medible; si fallan, los tours salen igual", async () => {
    const x = r(await llama("buscar_tours", { consulta: "machu picchu" }, deps({ paginas: async () => [{ nombre: "Machu Picchu: tours y excursiones", enlace: "https://travelpuzzle.com.mx/destinos/pe/cusco/machu-picchu" }] })));
    expect(x.structuredContent.paginas).toEqual([{ nombre: "Machu Picchu: tours y excursiones", enlace: "https://travelpuzzle.com.mx/destinos/pe/cusco/machu-picchu?utm_source=asistente-ia&utm_medium=conector" }]);
    const mal = r(await llama("buscar_tours", { consulta: "glaciar" }, deps({ paginas: async () => { throw new Error("D1"); } })));
    expect(mal.isError).toBeUndefined();
    expect(mal.structuredContent.resultados).toHaveLength(1);
    expect(mal.structuredContent.paginas).toBeUndefined();
  });
  it("REQ-11742, REQ-12200: solo páginas con tours con costo que no son de FREETOUR, primero la que tiene más; tope de 3", () => {
    const pagina = (slug: string, proveedores: string[]) => ({
      atraccion: { slug, es: slug, en: slug }, city: { name: "Cusco" }, href: `/destinos/pe/cusco/${slug}`,
      tours: proveedores.map((providerId) => ({ providerId, kind: "tour", price: 10, isFreeTour: false })),
    }) as unknown as AtraccionPagina;
    const x = paginasConCosto([pagina("solo-ft", ["freetour", "freetour"]), pagina("uno", ["tangol", "freetour"]), pagina("tres", ["tangol", "tangol", "tangol"]), pagina("dos", ["tangol", "tangol"]), pagina("otra", ["tangol"])], "https://travelpuzzle.com.mx/");
    expect(x.map((p) => p.enlace.split("/").pop())).toEqual(["tres", "dos", "uno"]);
    expect(x[0]).toEqual({ nombre: expect.stringContaining("tres"), enlace: "https://travelpuzzle.com.mx/destinos/pe/cusco/tres" });
  });
});

describe("REQ-11742: qué proveedores salen", () => {
  it("REQ-11742: FREETOUR no va con los de costo; una agencia sin alta en el candado no sale; Tangol solo con su bandera", () => {
    expect(proveedoresConector(["sin-alta"], true)).toEqual(["propios", "tangol"]);
    expect(proveedoresConector([], false)).toEqual(["propios"]);
  });
});

describe("REQ-12396: registro oficial de conectores (MCP Registry)", () => {
  it("REQ-12396: el sitio publica la prueba de dominio con una llave pública Ed25519", () => {
    const prueba = readFileSync("public/.well-known/mcp-registry-auth", "utf8").trim();
    const llave = /^v=MCPv1; k=ed25519; p=([A-Za-z0-9+/]+=*)$/.exec(prueba)?.[1] ?? "";
    expect(Buffer.from(llave, "base64")).toHaveLength(32);
  });
});

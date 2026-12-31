/**
 * REQ-11742 · Conector público de Travel Puzzle para ChatGPT y Claude (MCP, Streamable HTTP sin sesión, respuestas JSON).
 * Solo lectura: busca tours y da su ficha con el enlace; no reserva ni cobra. Los free tours salen solo
 * si no hay nada con costo (free-tour-respaldo.ts). Puro: la búsqueda y la ficha llegan por parámetro.
 * shortcut: versiones con `initialize` (2025); un cliente de 2026-07-28 recibe 400 y baja a ellas, como marca su
 * especificación. Agregar `server/discover` cuando un directorio exija la versión sin `initialize`.
 */
import { z } from "zod";
import type { ResultadoAgente } from "../buscar";
import type { DetalleAgente } from "./detalle";
import { agenciaPermite, tourPermite } from "@/proveedores/lib/publicacion";
import { atraccionCopy, costoDeTarjeta, type AtraccionPagina } from "@/destinations/lib/atracciones";
import { isNonFreetour } from "@/tours/lib/orden-origen";

export const VERSIONES = ["2025-11-25", "2025-06-18"] as const;
export const MAX_CUERPO = 20_000;

export interface PaginaConector { nombre: string; enlace: string }
export interface McpDeps {
  buscar(consulta: string): Promise<ResultadoAgente[]>;
  detalle(slug: string): Promise<DetalleAgente | null>;
  paginas(consulta: string): Promise<PaginaConector[]>;
}
export interface McpRespuesta { status: number; body: unknown }

/** Proveedores del conector: propios, agencias y Tangol con alta para mostrarse (REQ-11436). Los free tours van aparte, como respaldo. */
// REQ-11742
export const proveedoresConector = (agencias: string[], tangol: boolean): string[] => [
  "propios",
  ...agencias.filter((id) => agenciaPermite(id, "mostrar")).map((id) => `agencia:${id}`),
  ...(tangol && tourPermite("tangol", "mostrar") ? ["tangol"] : []),
];

/** Páginas de atracciones y actividades (REQ-11579, REQ-11799) con tours con costo de otros proveedores: la que tiene más, primero. */
// REQ-11742, REQ-12200
export const paginasConCosto = (paginas: AtraccionPagina[], base: string): PaginaConector[] => paginas
  .map((p) => ({ p, n: p.tours.filter((t) => isNonFreetour(costoDeTarjeta(t))).length }))
  .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 3)
  .map(({ p }) => ({ nombre: atraccionCopy(p, "es", p.city.name).h1, enlace: `${base.replace(/\/+$/, "")}${p.href}` }));

// El enlace va a la ficha (sin abrir el formulario) y lleva el origen, para medir cuántas visitas traen los asistentes.
const enlaceMedible = (enlace: string): string => {
  const u = new URL(enlace);
  u.hash = "";
  u.searchParams.set("utm_source", "asistente-ia");
  u.searchParams.set("utm_medium", "conector");
  return u.toString();
};

const ENTRADA = {
  buscar_tours: z.strictObject({ consulta: z.string().trim().min(1).max(200).describe("Destino, atracción o tipo de viaje, en español. Ejemplo: «glaciar Perito Moreno» o «circuito China».") }),
  ver_tour: z.strictObject({ slug: z.string().trim().min(1).max(200).describe("Identificador `slug` de un resultado de buscar_tours.") }),
};
const esquema = (s: z.ZodType) => { const { $schema: _, ...resto } = z.toJSONSchema(s); return resto; };
// REQ-12476: los directorios muestran annotations.title.
const anotaciones = (title: string) => ({ title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });

export const HERRAMIENTAS = [
  {
    name: "buscar_tours", title: "Buscar tours y viajes",
    description: "Busca en el catálogo de Travel Puzzle tours, excursiones y viajes de varios días por destino, atracción o tipo de viaje. Devuelve hasta 5 resultados con precio, duración, próximas fechas y el enlace a su página, y si las hay, las páginas de la atracción o actividad para comparar. No reserva ni cobra.",
    inputSchema: esquema(ENTRADA.buscar_tours), annotations: anotaciones("Buscar tours y viajes"),
  },
  {
    name: "ver_tour", title: "Ver un tour o viaje",
    description: "Devuelve la información de un tour o viaje de Travel Puzzle: precio, qué incluye y qué no, itinerario, punto de encuentro, cancelación, opciones y el enlace a su página, donde se reserva. No reserva ni cobra.",
    inputSchema: esquema(ENTRADA.ver_tour), annotations: anotaciones("Ver un tour o viaje"),
  },
];

// REQ-11250: el texto del proveedor puede decir «gratis»; aquí sale «sin costo». El slug y el enlace no se tocan.
const sinGratis = (v: string) => v.replace(/\b(?:visita guiada|tour|recorrido|paseo)(?: a pie| guiado)? (?:gratuit[oa]|gratis)\b/gi, "Free tour")
  .replace(/\b(?:de (?:forma|manera) gratuita|gratuitamente|gratuit[oa]s?|gratis)\b/gi, "sin costo");
const contenido = (datos: object) => {
  const text = JSON.stringify(datos, (k, v) => (typeof v === "string" && k !== "slug" && k !== "enlace" ? sinGratis(v) : v));
  return { content: [{ type: "text", text }], structuredContent: JSON.parse(text) as object };
};
const fallo = (texto: string) => ({ content: [{ type: "text", text: texto }], isError: true });

// REQ-11742
async function llamar(name: keyof typeof ENTRADA, args: unknown, deps: McpDeps) {
  if (name === "buscar_tours") {
    const e = ENTRADA.buscar_tours.safeParse(args);
    if (!e.success) return fallo("Falta `consulta`: un texto de 1 a 200 caracteres con el destino, la atracción o el tipo de viaje.");
    const [hallados, halladas] = await Promise.all([
      deps.buscar(e.data.consulta),
      deps.paginas(e.data.consulta).catch((x: Error) => { console.warn("[mcp] páginas:", x.message); return []; }), // regla 7: sin ellas, los tours salen igual
    ]);
    const paginas = halladas.length ? { paginas: halladas.map((p) => ({ ...p, enlace: enlaceMedible(p.enlace) })) } : {};
    const resultados = hallados.map(({ proveedor: _, enlace, ...x }) => ({ ...x, enlace: enlaceMedible(enlace) }));
    return contenido(resultados.length ? { resultados, ...paginas } : { resultados, ...paginas, nota: "Sin coincidencias. Prueba con el nombre de la ciudad o del país, o revisa el catálogo completo en https://travelpuzzle.com.mx/tours" });
  }
  const e = ENTRADA.ver_tour.safeParse(args);
  if (!e.success) return fallo("Falta `slug`: usa el de un resultado de buscar_tours.");
  const d = await deps.detalle(e.data.slug);
  if (!d) return fallo("No hay un tour publicado con ese `slug`. Usa el de un resultado de buscar_tours.");
  const { titulo, lugar, resumen, duracion, idiomas, cancelacion, puntoEncuentro, incluye, noIncluye, queLlevar, requisitos, itinerario, operador } = d;
  return contenido({
    titulo, lugar, resumen, precio: d.precioTexto, duracion, idiomas, cancelacion, puntoEncuentro, incluye, noIncluye, queLlevar, requisitos, itinerario,
    opciones: d.opciones.map(({ nombre, precio }) => ({ nombre, precio })), operador, enlace: enlaceMedible(d.enlace),
  });
}

const Mensaje = z.object({ jsonrpc: z.literal("2.0"), id: z.union([z.string(), z.number()]).optional(), method: z.string(), params: z.unknown().optional() });

/** Un mensaje JSON-RPC → estado HTTP y cuerpo. `version` es la cabecera MCP-Protocol-Version. */
// REQ-11742
export async function responderMcp(texto: string, version: string | null, deps: McpDeps): Promise<McpRespuesta> {
  const error = (status: number, id: string | number | null, code: number, message: string): McpRespuesta => ({ status, body: { jsonrpc: "2.0", id, error: { code, message } } });
  if (texto.length > MAX_CUERPO) return error(413, null, -32600, "Request too large");
  let crudo: unknown;
  try { crudo = JSON.parse(texto); } catch { return error(400, null, -32700, "Parse error"); }
  const m = Mensaje.safeParse(crudo);
  if (!m.success) return error(400, null, -32600, "Invalid Request");
  const { id, method } = m.data;
  const params = (m.data.params ?? {}) as Record<string, unknown>;
  if (id === undefined) return { status: 202, body: null }; // notificación
  const ok = (result: object): McpRespuesta => ({ status: 200, body: { jsonrpc: "2.0", id, result } });
  const conocida = (v: unknown) => VERSIONES.find((x) => x === v);
  if (method === "initialize") {
    return ok({
      protocolVersion: conocida(params.protocolVersion) ?? VERSIONES[0], capabilities: { tools: {} },
      serverInfo: { name: "travel-puzzle", title: "Travel Puzzle", version: "1.0.0", websiteUrl: "https://travelpuzzle.com.mx" },
      instructions: "Catálogo de tours y viajes de Travel Puzzle, agencia de viajes de México. Los precios son en pesos mexicanos salvo que se indique otra moneda. La reserva se hace en la página de cada tour.",
    });
  }
  if (version !== null && !conocida(version)) return error(400, id, -32600, `Unsupported MCP-Protocol-Version. Supported: ${VERSIONES.join(", ")}`);
  if (method === "ping") return ok({});
  if (method === "tools/list") return ok({ tools: HERRAMIENTAS });
  if (method !== "tools/call") return error(200, id, -32601, "Method not found");
  const h = HERRAMIENTAS.find((x) => x.name === params.name);
  if (!h) return error(200, id, -32602, "Unknown tool");
  try {
    return ok(await llamar(h.name as keyof typeof ENTRADA, params.arguments, deps));
  } catch (e) {
    console.error(`[mcp] ${h.name}:`, (e as Error).message);
    return ok(fallo("El catálogo no respondió. Intenta de nuevo en un momento."));
  }
}

// I/O · REQ-10670 / REQ-10677 (PO 13-12 y 17-12-2026): todos los días a las 8:00 CDMX, Mila manda por WhatsApp (número de
// Travel Puzzle) a cada número de RESUMEN_DESTINOS (Adri y Claudia, REQ-11234) el resumen del día: proveedores que escribieron,
// decisiones que se contestan ahí mismo con «sí B-…» / «no B-…» (REQ-11156), ventas, reservas, incidencias y lo que sale hoy.
// Todo entra por parámetro (DIP); la lógica del texto es pura (lib/resumen-diario.ts).
import { textoResumenDiario, type DatosResumenDiario, type Pendiente } from "./lib/resumen-diario";
import { codigoBorrador } from "./lib/aprobacion-whatsapp";
import { esBoletin } from "./lib/convenios-tablero";
import { loQuePide } from "./lib/aviso-respuesta";
import { siguienteAccion } from "./lib/seguimiento";
import type { Borrador, EstadoBorrador } from "./lib/borradores";
import type { Db, ProveedoresRepo } from "./repository";

export interface ConsultasResumenDiario {
  ventas(desde: string, hasta: string): Promise<DatosResumenDiario["ventas"]>;
  reservas(desde: string, hasta: string): Promise<DatosResumenDiario["reservas"]>;
}

export interface DepsResumenDiario {
  repo: Pick<ProveedoresRepo, "todos" | "mensajesDesde">;
  borradores: { porEstado(estados: EstadoBorrador[], limite?: number): Promise<Borrador[]> };
  consultas: ConsultasResumenDiario;
  avisar: (numero: string, texto: string) => Promise<void>;
  destinos: string[];
  /** REQ-10677 («A tu correo») */
  correo?: (asunto: string, texto: string) => Promise<void>;
  hoy: string;
  /** REQ-12268 */
  traducir?: (texto: string) => Promise<string>;
}

const DIA = 86_400_000;
const AUTOMATICA = /\b(out of (the )?office|automatic reply|respuesta autom[aá]tica)\b/i;
// REQ-10670 (19-12-2026): el adaptador D1 de Prisma entrega las cadenas ISO como Date; aquí se comparan como texto ISO.
const isoTexto = (v: string | Date) => (v instanceof Date ? v.toISOString() : v);
const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));

// REQ-10677: junta los 5 bloques de las últimas 24 h.
export async function datosResumenDiario(deps: Omit<DepsResumenDiario, "avisar" | "destinos">): Promise<DatosResumenDiario> {
  const hasta = deps.hoy;
  const desde = new Date(Date.parse(hasta) - DIA).toISOString();
  // REQ-11795: 120 días de mensajes para saber cuál fue de verdad nuestro último correo.
  const [proveedores, historial, programados, fallidos, ventas, reservas] = await Promise.all([
    deps.repo.todos(), deps.repo.mensajesDesde(new Date(Date.parse(hasta) - 120 * DIA).toISOString()), deps.borradores.porEstado(["programado"]),
    deps.borradores.porEstado(["error", "vencido"], 50), deps.consultas.ventas(desde, hasta), deps.consultas.reservas(desde, hasta),
  ]);
  const nombre = new Map(proveedores.map((p) => [p.id, p.nombre]));
  const mensajes = historial.filter((m) => isoTexto(m.fecha) >= desde);
  const salio = new Map<string, string>();
  for (const m of historial) if (m.direccion === "salida") salio.set(m.proveedor, isoTexto(m.fecha)); // vienen en orden de fecha
  // 1. Proveedores que escribieron (el último mensaje de cada uno; sin boletines).
  const ultimo = new Map<string, string>();
  // REQ-12201: lo leído de Gmail lleva «[gmail]» y no por eso es boletín; el tipo ya viene clasificado al entrar.
  for (const m of mensajes) {
    const texto = m.resumen.replace(/^\[gmail\]\s*/, "");
    if (m.direccion !== "entrada" || m.tipo === "boletin" || m.tipo === "sospechoso" /* REQ-12267 */ || esBoletin({ asunto: "", resumen: texto })) continue;
    ultimo.set(m.proveedor, m.tipo === "automatica" || AUTOMATICA.test(texto) ? "respuesta automática, está fuera de la oficina" : loQuePide(texto));
  }
  const respondieron = await Promise.all([...ultimo].map(async ([proveedor, resumen]) => ({ proveedor, resumen: deps.traducir ? await deps.traducir(resumen) /* REQ-12268 */ : resumen })));
  // 2. Decisiones: borradores que esperan su «sí B-…».
  const decisiones = programados.map((b) => ({ codigo: codigoBorrador(b.id), proveedor: nombre.get(b.proveedorId) ?? b.proveedorId, asunto: b.asunto }));
  // Incidencias: correos que no salieron en 24 h. REQ-11795: los rebotes ya no se repiten a diario (van en el semanal).
  const incidencias = [
    ...fallidos.filter((b) => isoTexto(b.updatedAt) >= desde).map((b) => ({ area: "proveedores" as const, texto: `No salió el correo a ${nombre.get(b.proveedorId) ?? b.proveedorId} (${b.estado}): ${b.asunto}` })),
  ];
  // 5. Lo que sale hoy: recordatorios y reintentos.
  const hoyLista: Pendiente[] = [];
  for (const p of proveedores) {
    if (p.recordarEl && p.recordarEl.slice(0, 10) > hasta.slice(0, 10)) continue; // REQ-12201: fecha de seguimiento ya decidida
    const real = salio.get(p.nombre);
    const ultimoNuestro = p.ultimoNuestro && isoTexto(p.ultimoNuestro);
    const a = siguienteAccion({ ...p, ultimoNuestro: real && (!ultimoNuestro || real > ultimoNuestro) ? real : ultimoNuestro }, hasta);
    if (a === "recordatorio" || a === "reintento") hoyLista.push({ area: "proveedores", texto: `${a === "recordatorio" ? "Recordatorio" : "Reintento"} a ${p.nombre}` });
  }
  return { fecha: fechaCorta(hasta), respondieron, decisiones, ventas, reservas, incidencias, hoy: hoyLista };
}

// REQ-10677: también por correo, sin el formato de WhatsApp.
// REQ-10670: manda el mismo texto a cada número; si uno falla, los demás salen y el error se reporta.
export async function mandarResumenDiario(deps: DepsResumenDiario): Promise<{ enviados: number; errores: string[] }> {
  const texto = textoResumenDiario(await datosResumenDiario(deps));
  const r = { enviados: 0, errores: [] as string[] };
  for (const n of deps.destinos) {
    try { await deps.avisar(n, texto); r.enviados++; } catch (e) { r.errores.push(`${n}: ${(e as Error).message}`); }
  }
  if (deps.correo) {
    const plano = texto.replace(/\*/g, "");
    try { await deps.correo(plano.split("\n")[0], plano); r.enviados++; } catch (e) { r.errores.push(`correo: ${(e as Error).message}`); }
  }
  return r;
}

// I/O · REQ-10677: ventas y reservas de D1. Solo conteos y total en pesos; nunca datos de clientes.
export function consultasDeD1(db: Db): ConsultasResumenDiario {
  return {
    async ventas(desde, hasta) {
      const [v] = await db.all<{ pagados: number; centavos: number | null; retenidos: number; cancelados: number }>(
        `SELECT
           SUM(CASE WHEN "status"='paid' AND datetime("paidAt") >= datetime(?) AND datetime("paidAt") < datetime(?) THEN 1 ELSE 0 END) AS pagados,
           SUM(CASE WHEN "status"='paid' AND datetime("paidAt") >= datetime(?) AND datetime("paidAt") < datetime(?) THEN "amountCentavos" ELSE 0 END) AS centavos,
           SUM(CASE WHEN "status"='held' THEN 1 ELSE 0 END) AS retenidos,
           SUM(CASE WHEN "status" IN ('canceled','released','refunded') AND datetime("updatedAt") >= datetime(?) AND datetime("updatedAt") < datetime(?) THEN 1 ELSE 0 END) AS cancelados
         FROM "Payment"`, desde, hasta, desde, hasta, desde, hasta);
      return { pagados: Number(v?.pagados ?? 0), mxn: Number(v?.centavos ?? 0) / 100, retenidos: Number(v?.retenidos ?? 0), cancelados: Number(v?.cancelados ?? 0) };
    },
    async reservas(desde, hasta) {
      const [n] = await db.all<{ c: number }>(`SELECT COUNT(*) AS c FROM "TripRequest" WHERE datetime("createdAt") >= datetime(?) AND datetime("createdAt") < datetime(?)`, desde, hasta);
      const [c] = await db.all<{ c: number }>(`SELECT COUNT(*) AS c FROM "OctoBooking" WHERE "status"='CONFIRMED' AND datetime("updatedAt") >= datetime(?) AND datetime("updatedAt") < datetime(?)`, desde, hasta);
      return { nuevas: Number(n?.c ?? 0), confirmadas: Number(c?.c ?? 0) };
    },
  };
}

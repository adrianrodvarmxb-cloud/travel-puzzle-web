// Puro · REQ-11289 (PO, 11-12-2026): Adri le pregunta a Mila por WhatsApp «estado Exotic» (o «estado <proveedor>») y recibe
// un resumen corto del seguimiento: etapa, último mensaje (de quién y cuándo), siguiente acción con fecha y borradores
// pendientes con su código B-XXXXXX. Nunca muestra netos, comisiones, cuentas ni montos (filtro de REQ-11251).
// Sin red, sin base, sin reloj.
import type { EstadoProveedor, Etapa } from "./etapas";
import type { Borrador } from "./borradores";
import { abiertas, type Pregunta } from "./preguntas";
import { codigoBorrador } from "./aprobacion-whatsapp";
import { revisarSeguimiento } from "./metodo-seguimiento";

/** REQ-11289: lo que el resumen necesita de cada proveedor (subconjunto de `ProveedorFila`). */
export interface ProveedorEstado extends EstadoProveedor {
  id: string;
  nombre: string;
  preguntas?: readonly Pregunta[];
}

export interface UltimoMensaje { direccion: "entrada" | "salida"; tipo: string; fecha: string; resumen?: string }

const MAX_NOMBRE = 60;

/** REQ-11289: «estado <proveedor>» → el nombre tal cual; cualquier otro texto → null. */
export function leerComandoEstado(texto: string): string | null {
  const m = /^\s*estado\s+(.+?)\s*[.?!]?\s*$/i.exec(texto ?? "");
  if (!m) return null;
  const nombre = m[1].trim();
  return nombre && nombre.length <= MAX_NOMBRE ? nombre : null;
}

/** REQ-11289: sin acentos, minúsculas, guiones y signos como espacio. */
export const normalizar = (s: string): string =>
  String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const compacto = (s: string) => normalizar(s).replace(/ /g, "");

export type Busqueda<P> = { ok: true; proveedor: P } | { ok: false; respuesta: string };

const nombres = (xs: readonly { nombre: string }[], max: number) => {
  const n = xs.map((x) => x.nombre).sort((a, b) => a.localeCompare(b, "es"));
  return n.length > max ? `${n.slice(0, max).join(", ")} y ${n.length - max} más` : n.join(", ");
};

/** REQ-11289: por nombre o slug, tolerante a acentos y mayúsculas. El exacto gana; con 0 o 2+ coincidencias, da opciones. */
export function buscarProveedor<P extends { id: string; nombre: string }>(lista: readonly P[], consulta: string): Busqueda<P> {
  const q = compacto(consulta);
  if (!q) return { ok: false, respuesta: "Escribe «estado <proveedor>», por ejemplo «estado Exotic»." };
  const exactos = lista.filter((p) => compacto(p.nombre) === q || compacto(p.id) === q);
  const hallados = exactos.length ? exactos : lista.filter((p) => compacto(p.nombre).includes(q) || compacto(p.id).includes(q));
  if (hallados.length === 1) return { ok: true, proveedor: hallados[0] };
  if (hallados.length > 1)
    return { ok: false, respuesta: `Hay ${hallados.length} proveedores que coinciden con «${consulta}»: ${nombres(hallados, 8)}. Escribe «estado <nombre completo>».` };
  if (!lista.length) return { ok: false, respuesta: "Todavía no hay proveedores en el seguimiento." };
  return { ok: false, respuesta: `No encontré un proveedor «${consulta}». Tengo: ${nombres(lista, 12)}. Escribe «estado <nombre>».` };
}

const ETAPA: Record<Etapa, string> = {
  por_contactar: "Por contactar", contactado: "Contactado, esperando respuesta", respondio: "Respondió, nos toca contestar",
  en_alta: "En alta", activo: "Activo", sin_respuesta: "Sin respuesta",
};

const DIA = 86_400_000;
const soloFecha = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const aIso = (t: number) => new Date(t).toISOString().slice(0, 10);
/** «2026-12-09…» → «09-12-2026» (como escribe el PO). */
const dmy = (iso: string) => { const [a, m, d] = iso.slice(0, 10).split("-"); return `${d}-${m}-${a}`; };

/** REQ-11289: N días hábiles (lunes a viernes) después de la fecha, como cuenta `siguienteAccion` (REQ-1293). */
function masDiasHabiles(iso: string, n: number): string {
  let t = soloFecha(iso), k = 0;
  while (k < n) { t += DIA; const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) k++; }
  return aIso(t);
}
const masMeses = (iso: string, m: number) => { const d = new Date(soloFecha(iso)); d.setUTCMonth(d.getUTCMonth() + m); return aIso(d.getTime()); };

const pendientes = (p: { id: string }, borradores: readonly Borrador[]) =>
  borradores.filter((b) => b.proveedorId === p.id && b.estado === "programado").slice().sort((a, b) => (a.enviarEn < b.enviarEn ? -1 : a.enviarEn > b.enviarEn ? 1 : 0));

/** REQ-11289: qué sigue y cuándo (AAAA-MM-DD). Un borrador pendiente va primero: sin el «sí» de Adri no sale nada. */
export function siguientePaso(p: ProveedorEstado, borradores: readonly Borrador[], hoy: string): { accion: string; fecha?: string } {
  const b = pendientes(p, borradores)[0];
  if (b) return { accion: `Tu «sí» o «no» a ${codigoBorrador(b.id)}`, fecha: b.enviarEn.slice(0, 10) };
  switch (p.etapa) {
    case "contactado":
      if (!p.ultimoNuestro || (p.ultimoSuyo && p.ultimoSuyo >= p.ultimoNuestro)) return { accion: "Revisar el hilo", fecha: hoy.slice(0, 10) };
      return { accion: p.recordatorios >= 2 ? "Marcarlo sin respuesta" : "Recordatorio", fecha: masDiasHabiles(p.ultimoNuestro, 5) };
    case "sin_respuesta":
      return p.sinRespuestaDesde ? { accion: "Reintento", fecha: masMeses(p.sinRespuestaDesde, 2) } : { accion: "Reintento" };
    case "respondio":
      return { accion: "Contestar su último correo", fecha: hoy.slice(0, 10) };
    case "en_alta": {
      const n = abiertas(p.preguntas ?? []).length;
      return { accion: n ? `Cerrar el alta (${n} ${n === 1 ? "pregunta abierta" : "preguntas abiertas"})` : "Cerrar el alta" };
    }
    case "activo":
      return { accion: "Ninguna: ya está activo" };
    default:
      return { accion: "Primer correo (presentación)" };
  }
}

/** REQ-11251/REQ-11289: un texto que trae netos, comisión, montos, cuentas o datos fiscales no se muestra. */
const seguro = (t?: string | null): string | null => {
  const s = (t ?? "").replace(/\s+/g, " ").trim();
  return s && !revisarSeguimiento(s).length ? s : null;
};
const corto = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

function lineaUltimo(p: ProveedorEstado, u?: UltimoMensaje): string {
  const m: UltimoMensaje | undefined = u ?? (() => {
    const suyo = p.ultimoSuyo, nuestro = p.ultimoNuestro;
    if (!suyo && !nuestro) return undefined;
    return suyo && (!nuestro || suyo >= nuestro) ? { direccion: "entrada" as const, tipo: "", fecha: suyo } : { direccion: "salida" as const, tipo: "", fecha: nuestro! };
  })();
  if (!m) return "Último mensaje: ninguno todavía.";
  const quien = m.direccion === "entrada" ? `de ${p.nombre}` : "nuestro";
  const tipo = m.tipo ? ` (${m.tipo})` : "";
  const resumen = seguro(m.resumen);
  return `Último mensaje: ${quien}${tipo}, ${dmy(m.fecha)}${resumen ? `: ${corto(resumen, 160)}` : "."}`;
}

/** REQ-11289: el WhatsApp que recibe Adri. Corto, en español, sin montos. */
export function textoEstado(d: { proveedor: ProveedorEstado; ultimo?: UltimoMensaje; borradores: readonly Borrador[]; hoy: string }): string {
  const p = d.proveedor;
  const sig = siguientePaso(p, d.borradores, d.hoy);
  const suyos = pendientes(p, d.borradores);
  const out = [`Estado de ${p.nombre}`, `Etapa: ${ETAPA[p.etapa] ?? p.etapa}`, lineaUltimo(p, d.ultimo), `Siguiente acción: ${sig.accion}${sig.fecha ? ` · ${dmy(sig.fecha)}` : ""}`];
  if (!suyos.length) out.push("Borradores pendientes: ninguno.");
  else {
    out.push(`Borradores pendientes (${suyos.length}):`);
    for (const b of suyos.slice(0, 3)) {
      const asunto = seguro(b.asunto);
      out.push(`• ${codigoBorrador(b.id)} · ${b.tipo}${asunto ? ` · «${corto(asunto, 80)}»` : ""} · programado ${dmy(b.enviarEn)}`);
    }
    if (suyos.length > 3) out.push(`• y ${suyos.length - 3} más en el panel.`);
    out.push("Responde «sí B-…» para enviarlo o «no B-…» para no mandarlo.");
  }
  return out.join("\n");
}

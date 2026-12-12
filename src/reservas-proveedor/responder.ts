// I/O · REQ-11264 y REQ-11266 (plan REQ-11153, PR 3; gate A firmado): la respuesta del proveedor.
// - Enlace firmado (página mínima): «Confirmo» exige número, nombre, fecha, hora y personas → lib/estado.confirmar();
//   «No hay lugar» → 'rechazada'. Un solo uso: el UPDATE borra tokenHash solo si sigue igual.
// - Correo con [TP-…] en el asunto o en el hilo: rechazo claro → 'rechazada'; lo demás → 'revision'. Nunca 'confirmada'.
// Tras cada respuesta se avisa al PO. Aquí NO se cobra ni se libera.
// TODO PR 4 (gate C/D) conecta settleHold: `alResolver` queda como dependencia opcional y hoy nadie la pasa.
import { confirmar, transitar, type EstadoSolicitud } from "./lib/estado";
import { folioDelToken, verificarToken } from "./lib/token";
import { folioReserva, horaProveedor } from "./lib/solicitud";
import { leerConfirmo, leerRechazo, paginaFormulario, paginaHecho, paginaInvalida, type Idioma } from "./lib/pagina";
import { clasificarRespuesta, textoPropio } from "./lib/respuesta";
import { avisoRespuestaCorreo, avisoRespuestaEnlace } from "./lib/avisos";
import type { ReservasRepo, Solicitud } from "./repo";

export interface DepsResponder {
  repo: Pick<ReservasRepo, "porFolio" | "usarEnlace" | "porEstado" | "cambiar">;
  ahora: Date;
  secreto: string;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  log?: (m: string) => void;
  /** TODO PR 4 (gate C/D): cobrar o liberar (settleHold). No conectada en este PR: nadie la pasa. */
  alResolver?: (ref: string, estado: "confirmada" | "rechazada") => Promise<unknown>;
}

export interface Pagina { status: number; html: string }

const resolver = (d: DepsResponder, r: string, e: "confirmada" | "rechazada") => d.alResolver?.(r, e).catch((x) => d.log?.(`[reserva-proveedor] alResolver ${r}: ${(x as Error).message}`));
const avisar = (d: DepsResponder, a: { asunto: string; texto: string }) => d.avisarPO(a.asunto, a.texto).catch((e) => d.log?.(`[reserva-proveedor] aviso al PO: ${(e as Error).message}`));
const ref = (s: Solicitud) => ({ folio: folioReserva(s.ref), proveedor: s.detalle.proveedor ?? s.proveedorId, viaje: s.detalle.viaje ?? "" });

async function abrir(token: string, d: DepsResponder) {
  const folio = folioDelToken(token);
  const s = folio ? await d.repo.porFolio(folio) : null;
  const idioma: Idioma = s?.detalle.idioma === "en" ? "en" : "es";
  if (!s) return { ok: false as const, pagina: { status: 404, html: paginaInvalida(idioma, "formato") } };
  const v = await verificarToken(d.secreto, token, { ahora: d.ahora.getTime(), hashGuardado: s.tokenHash });
  if (!v.ok) return { ok: false as const, pagina: { status: v.motivo === "vencido" || v.motivo === "usado" ? 410 : 404, html: paginaInvalida(idioma, v.motivo) } };
  return { ok: true as const, s, accion: v.accion, idioma };
}

const resumen = (s: Solicitud) => ({
  folio: ref(s).folio, viaje: s.detalle.viaje ?? "",
  pedido: { fecha: s.detalle.fecha ?? "", hora: s.detalle.hora ?? null, personas: Number(s.detalle.personas) || 0, puntoEncuentro: s.detalle.puntoEncuentro ?? null },
  corte: s.corteAt ? horaProveedor(s.corteAt, s.detalle.zonaHoraria || "America/Mexico_City") : "",
});

/** REQ-11264: GET del enlace: muestra el resumen y el formulario. No cambia nada (los antivirus de correo abren enlaces). */
export async function verEnlace(token: string, d: DepsResponder): Promise<Pagina> {
  const a = await abrir(token, d);
  if (!a.ok) return a.pagina;
  return { status: 200, html: paginaFormulario({ idioma: a.idioma, accion: a.accion, resumen: resumen(a.s) }) };
}

/** REQ-11264: POST del enlace: «Confirmo» o «No hay lugar». */
export async function responderEnlace(token: string, form: Record<string, string>, d: DepsResponder): Promise<Pagina> {
  const a = await abrir(token, d);
  if (!a.ok) return a.pagina;
  const { s, idioma } = a;
  const ahora = d.ahora.toISOString();
  if (a.accion === "confirmar") {
    const f = leerConfirmo(form, idioma);
    if (!f.ok) return { status: 400, html: paginaFormulario({ idioma, accion: "confirmar", resumen: resumen(s), errores: f.errores, valores: form }) };
    const r = confirmar(s.estado, resumen(s).pedido, f.confirmacion);
    if (!r.ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
    const estado = r.estado as "confirmada" | "revision";
    const ok = await d.repo.usarEnlace(s.id, s.tokenHash!, { estado, confirmacionProveedor: f.confirmacion.numeroConfirmacion, confirmadoPor: f.confirmacion.confirmadoPor,
      detalle: { ...s.detalle, motivos: r.motivos, nota: f.nota, respondidoAt: ahora, puntoEncuentro: f.confirmacion.puntoEncuentro ?? s.detalle.puntoEncuentro ?? null } }, ahora);
    if (!ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
    await avisar(d, avisoRespuestaEnlace(ref(s), { estado, numero: f.confirmacion.numeroConfirmacion, quien: f.confirmacion.confirmadoPor, motivos: r.motivos, nota: f.nota }));
    if (estado === "confirmada") await resolver(d, s.ref, "confirmada"); // TODO PR 4 (gate C/D) conecta settleHold
    return { status: 200, html: paginaHecho(idioma, estado) };
  }
  const r = transitar(s.estado, "rechazada");
  if (!r.ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
  const x = leerRechazo(form);
  const ok = await d.repo.usarEnlace(s.id, s.tokenHash!, { estado: "rechazada", confirmacionProveedor: null, confirmadoPor: x.nombre || null, detalle: { ...s.detalle, nota: x.nota, respondidoAt: ahora } }, ahora);
  if (!ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
  await avisar(d, avisoRespuestaEnlace(ref(s), { estado: "rechazada", quien: x.nombre, nota: x.nota }));
  await resolver(d, s.ref, "rechazada"); // TODO PR 4 (gate C/D) conecta settleHold (liberar)
  return { status: 200, html: paginaHecho(idioma, "rechazada") };
}

const EN_CURSO: EstadoSolicitud[] = ["enviada", "recordada", "revision"];

/**
 * REQ-11266: un correo que llega a comercial@. Si es de una solicitud abierta (por hilo o por [TP-…] en el asunto):
 * rechazo claro → 'rechazada' (y el enlace deja de servir); lo demás → 'revision' (el enlace sigue sirviendo para
 * «Confirmo»). Nunca 'confirmada'. Devuelve el folio tocado o null.
 */
export async function procesarRespuestaCorreo(c: { asunto: string; texto: string; inReplyTo?: string | null; references?: string[] | null }, d: DepsResponder): Promise<{ folio: string; estado: "rechazada" | "revision" } | null> {
  const abiertas = await d.repo.porEstado(EN_CURSO);
  const porFolio = new Map(abiertas.map((s) => [ref(s).folio, s]));
  const cl = clasificarRespuesta(c, abiertas.map((s) => ({ folio: ref(s).folio, messageId: s.messageId })));
  const s = cl ? porFolio.get(cl.folio) : undefined;
  if (!cl || !s) return null;
  const t = transitar(s.estado, cl.estado);
  if (!t.ok) return null;
  const ahora = d.ahora.toISOString();
  const ok = await d.repo.cambiar(s.id, s.estado, { estado: cl.estado, invalidarEnlace: cl.estado === "rechazada", detalle: { ...s.detalle, respondidoAt: ahora } }, ahora);
  if (!ok) return null;
  await avisar(d, avisoRespuestaCorreo(ref(s), { estado: cl.estado, extracto: textoPropio(c.texto) }));
  if (cl.estado === "rechazada") await resolver(d, s.ref, "rechazada"); // TODO PR 4 (gate C/D) conecta settleHold (liberar)
  return { folio: cl.folio, estado: cl.estado };
}

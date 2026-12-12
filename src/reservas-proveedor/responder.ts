// I/O · REQ-11264 y REQ-11266 (plan REQ-11153, PR 3; gate A firmado): la respuesta del proveedor.
// - Enlace firmado (página mínima): «Confirmo» exige número, nombre, fecha, hora y personas → lib/estado.confirmar();
//   «No hay lugar» → 'rechazada'. Un solo uso: el UPDATE borra tokenHash solo si sigue igual.
// - Correo con [TP-…] en el asunto o en el hilo: rechazo claro → 'rechazada'; lo demás → 'revision'. Nunca 'confirmada'.
// Tras cada respuesta se avisa al PO.
// REQ-11317 (gate C firmado) y REQ-11318 (gate D, opción recomendada): con `resolucion`, una 'confirmada' por el enlace
// se cobra sola (sin tope) y una 'rechazada' por el enlace se libera al instante, SOLO si el proveedor tiene cobroAuto=1;
// con 0 (los 8 hoy) el aviso al PO le pide hacerlo desde el panel. Un rechazo leído en un correo queda 'revision'.
// REQ-11319: cada 'confirmada' o 'rechazada' se le avisa al viajero (Mila o correo de respaldo).
// `alResolver` (PR 3) se conserva por compatibilidad; deps.ts ya no la pasa.
import { confirmar, transitar, type EstadoSolicitud } from "./lib/estado";
import { folioDelToken, verificarToken } from "./lib/token";
import { folioReserva, horaProveedor } from "./lib/solicitud";
import { leerConfirmo, leerRechazo, paginaFormulario, paginaHecho, paginaInvalida, type Idioma } from "./lib/pagina";
import { clasificarRespuesta, textoPropio } from "./lib/respuesta";
import { avisoRespuestaCorreo, avisoRespuestaEnlace } from "./lib/avisos";
import type { ReservasRepo, Solicitud } from "./repo";
import { avisarCliente, resolverDinero, type DepsResolucion } from "./resolucion";
import type { ResultadoDinero } from "./lib/dinero";

export interface DepsResponder {
  repo: Pick<ReservasRepo, "porFolio" | "usarEnlace" | "porEstado" | "cambiar">;
  ahora: Date;
  secreto: string;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  log?: (m: string) => void;
  /** PR 3, sin uso desde REQ-11317 (se conserva, reversible): gancho opcional tras resolver. */
  alResolver?: (ref: string, estado: "confirmada" | "rechazada") => Promise<unknown>;
  /** REQ-11317, REQ-11318, REQ-11319: cobrar o liberar (detrás de cobroAuto) y avisar al viajero. Sin ella, nada se mueve. */
  resolucion?: DepsResolucion;
}

export interface Pagina { status: number; html: string }

const resolver = (d: DepsResponder, r: string, e: "confirmada" | "rechazada") => d.alResolver?.(r, e).catch((x) => d.log?.(`[reserva-proveedor] alResolver ${r}: ${(x as Error).message}`));
// REQ-11317, REQ-11318: sin `resolucion` no se mueve nada (undefined → el aviso dice SIN_DINERO).
const cobrarOLiberar = (d: DepsResponder, s: Solicitud, e: "confirmada" | "rechazada"): Promise<ResultadoDinero | undefined> =>
  d.resolucion ? resolverDinero(s, e === "confirmada" ? { estado: "confirmada", origen: "enlace" } : { estado: "rechazada", origen: "enlace" }, d.resolucion) : Promise.resolve(undefined);
// REQ-11319
const alCliente = (d: DepsResponder, s: Solicitud, e: "confirmada" | "rechazada", extra: { cobrado?: boolean; liberada?: boolean }) =>
  d.resolucion ? avisarCliente(s, e, extra, d.resolucion.cliente) : Promise.resolve(null);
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
    const r = confirmar(s.estado, resumen(s).pedido, f.confirmacion, { nota: f.nota, precioSeMantiene: f.precioSeMantiene }); // REQ-11375
    if (!r.ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
    const estado = r.estado as "confirmada" | "revision";
    const ok = await d.repo.usarEnlace(s.id, s.tokenHash!, { estado, confirmacionProveedor: f.confirmacion.numeroConfirmacion, confirmadoPor: f.confirmacion.confirmadoPor,
      detalle: { ...s.detalle, motivos: r.motivos, nota: f.nota, respondidoAt: ahora, puntoEncuentro: f.confirmacion.puntoEncuentro ?? s.detalle.puntoEncuentro ?? null } }, ahora);
    if (!ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
    const resuelta: Solicitud = { ...s, estado, confirmacionProveedor: f.confirmacion.numeroConfirmacion, confirmadoPor: f.confirmacion.confirmadoPor,
      detalle: { ...s.detalle, puntoEncuentro: f.confirmacion.puntoEncuentro ?? s.detalle.puntoEncuentro ?? null } };
    // REQ-11317: primero el dinero (si toca), luego un solo aviso al PO con lo que pasó.
    const dinero = estado === "confirmada" ? await cobrarOLiberar(d, resuelta, "confirmada") : undefined;
    await avisar(d, avisoRespuestaEnlace(ref(s), { estado, numero: f.confirmacion.numeroConfirmacion, quien: f.confirmacion.confirmadoPor, motivos: r.motivos, nota: f.nota }, dinero));
    if (estado === "confirmada") {
      await alCliente(d, resuelta, "confirmada", { cobrado: dinero?.tipo === "cobrado" }); // REQ-11319
      await resolver(d, s.ref, "confirmada");
    }
    return { status: 200, html: paginaHecho(idioma, estado) };
  }
  const r = transitar(s.estado, "rechazada");
  if (!r.ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
  const x = leerRechazo(form);
  const ok = await d.repo.usarEnlace(s.id, s.tokenHash!, { estado: "rechazada", confirmacionProveedor: null, confirmadoPor: x.nombre || null, detalle: { ...s.detalle, nota: x.nota, respondidoAt: ahora } }, ahora);
  if (!ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
  const resuelta: Solicitud = { ...s, estado: "rechazada" };
  const dinero = await cobrarOLiberar(d, resuelta, "rechazada"); // REQ-11318
  await avisar(d, avisoRespuestaEnlace(ref(s), { estado: "rechazada", quien: x.nombre, nota: x.nota }, dinero));
  await alCliente(d, resuelta, "rechazada", { cobrado: false, liberada: dinero?.tipo === "liberado" }); // REQ-11319
  await resolver(d, s.ref, "rechazada");
  return { status: 200, html: paginaHecho(idioma, "rechazada") };
}

const EN_CURSO: EstadoSolicitud[] = ["enviada", "recordada", "revision"];

/**
 * REQ-11266: un correo que llega a comercial@. Si es de una solicitud abierta (por hilo o por [TP-…] en el asunto):
 * queda 'revision' (el enlace sigue sirviendo para «Confirmo» o «No hay lugar»). Nunca 'confirmada'.
 * REQ-11318 (gate D): un rechazo claro por correo ya no la deja 'rechazada' ni libera: queda 'revision' con un aviso al PO
 * de que parece no haber lugar (un correo es menos certero que el enlace). Devuelve el folio tocado o null.
 */
export async function procesarRespuestaCorreo(c: { asunto: string; texto: string; inReplyTo?: string | null; references?: string[] | null }, d: DepsResponder): Promise<{ folio: string; estado: "rechazada" | "revision" } | null> {
  const abiertas = await d.repo.porEstado(EN_CURSO);
  const porFolio = new Map(abiertas.map((s) => [ref(s).folio, s]));
  const cl = clasificarRespuesta(c, abiertas.map((s) => ({ folio: ref(s).folio, messageId: s.messageId })));
  const s = cl ? porFolio.get(cl.folio) : undefined;
  if (!cl || !s) return null;
  const rechazo = cl.estado === "rechazada"; // REQ-11318: se anota, pero no cierra
  const t = transitar(s.estado, "revision");
  if (!t.ok) return null;
  const ahora = d.ahora.toISOString();
  const ok = await d.repo.cambiar(s.id, s.estado, { estado: "revision", detalle: { ...s.detalle, respondidoAt: ahora, ...(rechazo && { rechazoPorCorreo: true }) } }, ahora);
  if (!ok) return null;
  await avisar(d, avisoRespuestaCorreo(ref(s), { estado: "revision", rechazo, extracto: textoPropio(c.texto) }));
  return { folio: cl.folio, estado: "revision" };
}

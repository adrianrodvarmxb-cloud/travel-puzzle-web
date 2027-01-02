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
import { pareceCambio } from "./lib/correo-cambio"; // REQ-12533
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
  repo: Pick<ReservasRepo, "porFolio" | "usarEnlace" | "porEstado" | "cambiar" | "todasDe">;
  ahora: Date;
  secreto: string;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  log?: (m: string) => void;
  /** PR 3, sin uso desde REQ-11317 (se conserva, reversible): gancho opcional tras resolver. */
  alResolver?: (ref: string, estado: "confirmada" | "rechazada") => Promise<unknown>;
  /** REQ-11317, REQ-11318, REQ-11319: cobrar o liberar (detrás de cobroAuto) y avisar al viajero. Sin ella, nada se mueve. */
  resolucion?: DepsResolucion;
  /**
   * REQ-11348, REQ-11349: el viaje del viajero. `estado` 'closed' = canceló (el enlace ya no confirma, no cobra ni le avisa);
   * `aplicarCambio` graba la fecha nueva cuando el proveedor confirma un cambio de fecha. Sin ella, solo la marca de la solicitud.
   */
  viaje?: {
    estado(ref: string): Promise<string | null>;
    aplicarCambio(ref: string, c: { fecha: string; hora: string | null; endDate: string | null; nota: string }, ahora: string): Promise<boolean>;
  };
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
  // REQ-12267: primero la firma; un enlace inventado no revela el estado ni mueve la solicitud.
  const v = await verificarToken(d.secreto, token, { ahora: d.ahora.getTime(), hashGuardado: s.tokenHash });
  if (!v.ok && v.motivo !== "vencido" && v.motivo !== "usado") return { ok: false as const, pagina: { status: 404, html: paginaInvalida(idioma, v.motivo) } };
  // REQ-11348: el viajero canceló (por Mila o el viaje quedó cerrado): «ya no está vigente», 410, sin tocar nada.
  if (s.detalle.canceladaPorCliente || s.detalle.reemplazadaPorCambio) return { ok: false as const, pagina: { status: 410, html: paginaInvalida(idioma, "cancelada") } };
  const cerrado = d.viaje ? await d.viaje.estado(s.ref).then((e) => e === "closed").catch(() => false) : false;
  if (cerrado) return { ok: false as const, cerrado: s, pagina: { status: 410, html: paginaInvalida(idioma, "cancelada") } };
  if (!v.ok) return { ok: false as const, pagina: { status: v.motivo === "vencido" || v.motivo === "usado" ? 410 : 404, html: paginaInvalida(idioma, v.motivo) } };
  return { ok: true as const, s, accion: v.accion, idioma };
}

const resumen = (s: Solicitud) => ({
  folio: ref(s).folio, viaje: s.detalle.viaje ?? "",
  pedido: { fecha: s.detalle.fecha ?? "", hora: s.detalle.hora ?? null, personas: Number(s.detalle.personas) || 0, puntoEncuentro: s.detalle.puntoEncuentro ?? null },
  pide: s.detalle.pide, // REQ-11871 REQ-11872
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
  if (!a.ok) {
    // REQ-11348: el proveedor intentó responder una solicitud de un viaje ya cancelado: se invalida y se avisa al PO.
    if ("cerrado" in a && a.cerrado) {
      const c = a.cerrado;
      if (["pendiente_aprobacion", "enviada", "recordada", "revision"].includes(c.estado)) await d.repo.cambiar(c.id, c.estado, { estado: "vencida", invalidarEnlace: true, detalle: { ...c.detalle, canceladaPorCliente: d.ahora.toISOString() } }, d.ahora.toISOString());
      await avisar(d, { asunto: `${ref(c).folio}: el proveedor respondió una reserva ya cancelada`, texto: `${ref(c).proveedor} intentó responder la solicitud de ${ref(c).viaje}, pero el viajero ya la había cancelado. No se confirmó, no se cobró y no se le avisó al viajero. Si el proveedor ya la había reservado, confirma con él la cancelación.` });
    }
    return a.pagina;
  }
  const { s, idioma } = a;
  const ahora = d.ahora.toISOString();
  const cambio = s.detalle.cambioDeFecha; // REQ-11349
  if (a.accion === "confirmar") {
    const f = leerConfirmo(form, idioma, s.detalle.pide);
    if (!f.ok) return { status: 400, html: paginaFormulario({ idioma, accion: "confirmar", resumen: resumen(s), errores: f.errores, valores: form }) };
    const r = confirmar(s.estado, resumen(s).pedido, f.confirmacion, { nota: f.nota, precioSeMantiene: f.precioSeMantiene, cancelacion: f.cancelacion }); // REQ-11375 REQ-11871
    if (!r.ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
    const estado = r.estado as "confirmada" | "revision";
    const dicho = { ...(f.cancelacion && { cancelacion: f.cancelacion }), // REQ-11871
      ...(f.emergencia && { emergencia: { telefono: f.emergencia, fuente: `Confirmación ${f.confirmacion.numeroConfirmacion} del operador (${ahora.slice(0, 10)})` } }) }; // REQ-11872
    const ok = await d.repo.usarEnlace(s.id, s.tokenHash!, { estado, confirmacionProveedor: f.confirmacion.numeroConfirmacion, confirmadoPor: f.confirmacion.confirmadoPor,
      detalle: { ...s.detalle, ...dicho, motivos: r.motivos, nota: f.nota, respondidoAt: ahora, puntoEncuentro: f.confirmacion.puntoEncuentro ?? s.detalle.puntoEncuentro ?? null } }, ahora);
    if (!ok) return { status: 410, html: paginaInvalida(idioma, "usado") };
    const resuelta: Solicitud = { ...s, estado, confirmacionProveedor: f.confirmacion.numeroConfirmacion, confirmadoPor: f.confirmacion.confirmadoPor,
      detalle: { ...s.detalle, ...dicho, puntoEncuentro: f.confirmacion.puntoEncuentro ?? s.detalle.puntoEncuentro ?? null } };
    // REQ-11317: primero el dinero (si toca), luego un solo aviso al PO con lo que pasó.
    // REQ-11349: un cambio de fecha no mueve dinero (eso ya se resolvió con la reserva original); se graba la fecha nueva.
    const dinero = estado === "confirmada" && !cambio ? await cobrarOLiberar(d, resuelta, "confirmada") : undefined;
    // REQ-12267 (F96): si la original nunca se confirmó, su retención sigue sin cobrar; el dinero no se mueve solo, se avisa.
    const sinCobrar = cambio && estado === "confirmada" && !(await d.repo.todasDe(s.ref)).some((r) => r.id !== s.id && r.estado === "confirmada")
      ? "\nOjo: la fecha original nunca se confirmó. Si la tarjeta sigue retenida, cóbrala en /admin/solicitudes." : "";
    const aplicado = estado === "confirmada" && cambio && d.viaje
      ? await d.viaje.aplicarCambio(s.ref, { fecha: s.detalle.fecha, hora: s.detalle.hora ?? null, endDate: cambio.endDate ?? null,
        nota: `Cambio de fecha confirmado por el proveedor (${f.confirmacion.numeroConfirmacion}): ${cambio.desde} → ${s.detalle.fecha}.` }, ahora).catch(() => false)
      : null;
    const aviso = avisoRespuestaEnlace(ref(s), { estado, numero: f.confirmacion.numeroConfirmacion, quien: f.confirmacion.confirmadoPor, motivos: r.motivos, nota: f.nota, cancelacion: f.cancelacion }, dinero);
    await avisar(d, cambio ? { ...aviso, texto: `${aviso.texto}\nCambio de fecha (${cambio.desde} → ${s.detalle.fecha}): ${aplicado ? "la nueva fecha ya quedó en la solicitud." : estado === "confirmada" ? "aplica la nueva fecha en /admin/solicitudes (no se pudo grabar sola)." : "revisa antes de aplicarla; la fecha original sigue."}${sinCobrar}` } : aviso);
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
  if (cambio) {
    // REQ-11349: sin lugar en la fecha nueva: la reserva se queda en la original; nada se libera ni se cancela.
    await avisar(d, { asunto: `${ref(s).folio}: sin lugar en la nueva fecha`, texto: `${ref(s).proveedor} no tiene lugar el ${s.detalle.fecha} (${ref(s).viaje})${x.nota ? `: «${x.nota}»` : ""}. La reserva se queda en la fecha original (${cambio.desde}); no se liberó ni se canceló nada. Avísale al viajero y ofrécele otra fecha.` });
    await resolver(d, s.ref, "rechazada");
    return { status: 200, html: paginaHecho(idioma, "rechazada") };
  }
  const dinero = await cobrarOLiberar(d, resuelta, "rechazada"); // REQ-11318
  await avisar(d, avisoRespuestaEnlace(ref(s), { estado: "rechazada", quien: x.nombre, nota: x.nota }, dinero));
  await alCliente(d, resuelta, "rechazada", { cobrado: false, liberada: dinero?.tipo === "liberado" }); // REQ-11319
  await resolver(d, s.ref, "rechazada");
  return { status: 200, html: paginaHecho(idioma, "rechazada") };
}

const EN_CURSO: EstadoSolicitud[] = ["enviada", "recordada", "revision"];
const CORREO_GRATUITO = /^(gmail|hotmail|outlook|yahoo|live|icloud|proton(mail)?)\./;

// REQ-12267: la misma dirección a la que se envió, o su dominio si es propio. Sin direcciones guardadas no hay con qué comparar.
export function deLaSolicitud(de: string, detalle: { para?: string[]; cc?: string[] }): boolean {
  const limpio = (x: string) => (/<([^<>]*)>/.exec(x)?.[1] ?? x).trim().toLowerCase();
  const pedidos = [...(detalle.para ?? []), ...(detalle.cc ?? [])].map(limpio);
  if (!pedidos.length) return true;
  const quien = limpio(de), dominio = quien.split("@")[1] ?? "";
  return pedidos.includes(quien) || (!CORREO_GRATUITO.test(dominio) && pedidos.some((p) => p.split("@")[1] === dominio));
}

/** REQ-12533: un proveedor sin API habla de cambiar una reserva ya confirmada: se avisa al equipo; nada se mueve solo. */
async function avisarCambioPorCorreo(c: Parameters<typeof procesarRespuestaCorreo>[0], d: DepsResponder): Promise<void> {
  if (!pareceCambio(c.texto)) return;
  const confirmadas = await d.repo.porEstado(["confirmada"]);
  const cl = clasificarRespuesta(c, confirmadas.map((s) => ({ folio: ref(s).folio, messageId: s.messageId })));
  const s = cl && confirmadas.find((x) => ref(x).folio === cl.folio);
  if (!s || (c.de && !deLaSolicitud(c.de, s.detalle))) return;
  await avisar(d, { asunto: `${ref(s).folio}: posible cambio en una reserva confirmada`, texto: `${ref(s).proveedor} escribió sobre ${ref(s).viaje}. No cambié nada ni le escribí al viajero.\nSi la fecha cambió, regístrala en /admin/solicitudes y el viajero recibe el aviso.\nDice: «${textoPropio(c.texto).slice(0, 400)}»` });
}

/**
 * REQ-11266: un correo que llega a comercial@. Si es de una solicitud abierta (por hilo o por [TP-…] en el asunto):
 * queda 'revision' (el enlace sigue sirviendo para «Confirmo» o «No hay lugar»). Nunca 'confirmada'.
 * REQ-11318 (gate D): un rechazo claro por correo ya no la deja 'rechazada' ni libera: queda 'revision' con un aviso al PO
 * de que parece no haber lugar (un correo es menos certero que el enlace). Devuelve el folio tocado o null.
 */
export async function procesarRespuestaCorreo(c: { asunto: string; texto: string; inReplyTo?: string | null; references?: string[] | null; de?: string }, d: DepsResponder): Promise<{ folio: string; estado: "rechazada" | "revision" } | null> {
  const abiertas = await d.repo.porEstado(EN_CURSO);
  const porFolio = new Map(abiertas.map((s) => [ref(s).folio, s]));
  const cl = clasificarRespuesta(c, abiertas.map((s) => ({ folio: ref(s).folio, messageId: s.messageId })));
  const s = cl ? porFolio.get(cl.folio) : undefined;
  if (!cl || !s) { await avisarCambioPorCorreo(c, d); return null; }
  // REQ-12267: el folio lo conoce también el viajero; de una dirección ajena no se mueve nada y se dice de quién llegó.
  if (c.de && !deLaSolicitud(c.de, s.detalle)) {
    await avisar(d, { asunto: `Reserva ${cl.folio}: correo de una dirección que no es la del proveedor`, texto: `Llegó de ${c.de} y no cambié nada. Si sí es del proveedor, confírmalo en /admin/solicitudes.\nDice: «${textoPropio(c.texto).slice(0, 400)}»` });
    return null;
  }
  const rechazo = cl.estado === "rechazada"; // REQ-11318: se anota, pero no cierra
  const t = transitar(s.estado, "revision");
  if (!t.ok) return null;
  const ahora = d.ahora.toISOString();
  const ok = await d.repo.cambiar(s.id, s.estado, { estado: "revision", detalle: { ...s.detalle, respondidoAt: ahora, ...(rechazo && { rechazoPorCorreo: true }) } }, ahora);
  if (!ok) return null;
  await avisar(d, avisoRespuestaCorreo(ref(s), { estado: "revision", rechazo, extracto: textoPropio(c.texto) }));
  return { folio: cl.folio, estado: "revision" };
}

// I/O · REQ-10693: la bandeja de borradores. `dejarBorrador` la usa la revisión diaria en vez de enviar; `enviarVencidos`
// corre en el cron de cada hora y manda por Resend solo lo que sigue «programado» y ya llegó a su hora. store, correo y
// reloj llegan por parámetro.
import type { OpcionPO } from "./lib/decision-po"; // REQ-11593
import type { Correo } from "./lib/correo";
import { aplicarAccion, avisoInterno, clasificar, enlaceBorrador, type Accion, type Borrador, type ModoBorradores } from "./lib/borradores";
import type { BorradoresRepo } from "./borrador-repo";
import { avisoParaAprobar, buscarPorCodigo, codigoBorrador, leerComandoBorrador } from "./lib/aprobacion-whatsapp"; // REQ-11156
import { revisarSeguimiento } from "./lib/metodo-seguimiento"; // REQ-11251
import type { Anotar } from "./expediente"; // REQ-11296
import { encadenar } from "./lib/hilo"; // REQ-11291
import { canalAutorizado, procesoDeTipo } from "./lib/canales"; // REQ-11302
import type { Expediente } from "./lib/expediente"; // REQ-11302

export interface DepsBorradores {
  repo: BorradoresRepo;
  /** Envío real (Resend). Solo lo llama `enviarVencidos`. */
  enviar: (c: Correo) => Promise<string>;
  hoy: string;
  siteUrl: string;
  nuevoId?: () => string;
  /** Aviso interno al PO (correo a adrianrodvar@ con copia a Claudia, o WhatsApp por el puente). */
  avisarPO?: (asunto: string, texto: string, opciones?: OpcionPO[]) => Promise<void>;
  log?: (m: string) => void;
  /** REQ-10762: «manual» (nada sale solo) o «auto». Sin esto, «auto» (comportamiento de REQ-10693). */
  modo?: ModoBorradores;
  /** REQ-10762: en modo manual, el único borrador que sale: el que el PO mandó con «Enviar ya». */
  soloId?: string;
  /** REQ-11296: agrega a la bitácora del expediente en R2 lo enviado y lo cancelado; un fallo no detiene nada. */
  anotar?: Anotar;
  /** REQ-11291: guarda la cadena del hilo del proveedor tras enviar (su último Message-ID es el real). Opcional (DIP). */
  guardarHilo?: (proveedorId: string, hilo: string, ahora: string) => Promise<void>;
  /** REQ-11302: el expediente del proveedor (R2) para revisar los canales autorizados antes del «sí». Sin esto, bloquea. */
  expediente?: (proveedorId: string) => Promise<Expediente | null | "error">;
}

/** REQ-10693: deja el correo como borrador programado y le avisa al PO con el enlace. Nunca envía. */
export async function dejarBorrador(c: Correo, p: { proveedorId: string; proveedor: string; tipo: string; enviarEn: string; zonaHoraria?: string; aprobacion?: { contexto: string; idioma: string; bloqueos?: string[] /* REQ-11302 */ } }, deps: DepsBorradores): Promise<{ id: string; enlace: string; enviarEn: string }> {
  const id = (deps.nuevoId ?? (() => crypto.randomUUID()))();
  const b = await deps.repo.crear({ id, proveedorId: p.proveedorId, tipo: p.tipo, para: c.to, cc: c.cc, asunto: c.subject, texto: c.text, inReplyTo: c.inReplyTo ?? null, enviarEn: p.enviarEn }, deps.hoy);
  const enlace = enlaceBorrador(deps.siteUrl, b.id);
  // REQ-11156: en modo «whatsapp» Adri recibe el correo completo con lo que Mila revisó y lo aprueba con «sí B-…».
  const aviso = deps.modo === "whatsapp" && p.aprobacion
    ? { asunto: `Aprobar seguimiento a ${p.proveedor} (${codigoBorrador(b.id)})`, texto: avisoParaAprobar({ borrador: b, proveedor: p.proveedor, idioma: p.aprobacion.idioma, contexto: p.aprobacion.contexto, enlace, bloqueos: [...revisarSeguimiento(b.texto), ...(p.aprobacion.bloqueos ?? [])] /* REQ-11251, REQ-11302 */ }) }
    : avisoInterno(b, p.proveedor, enlace, p.zonaHoraria, deps.modo ?? "auto");
  // REQ-11593: en modo «whatsapp» el aviso trae los botones Enviar / Cancelar (el mismo «sí/no B-…» de REQ-11156).
  const codigo = codigoBorrador(b.id);
  const opciones = deps.modo === "whatsapp" && p.aprobacion ? [{ titulo: "Enviar", comando: `sí ${codigo}` }, { titulo: "Cancelar", comando: `no ${codigo}` }] : undefined;
  await deps.avisarPO?.(aviso.asunto, aviso.texto, opciones).catch((e) => deps.log?.(`[borradores] aviso al PO: ${(e as Error).message}`));
  return { id: b.id, enlace, enviarEn: b.enviarEn };
}

/**
 * REQ-10693: manda lo que llegó a su hora; lo cancelado no sale; lo vencido hace más de 6 h se marca y no sale solo.
 * REQ-10762: en modo manual solo sale `deps.soloId` (el «Enviar ya» del PO); el cron no manda ni marca nada.
 */
export async function enviarVencidos(deps: DepsBorradores, remitente: string): Promise<{ enviados: number; vencidos: number; errores: string[]; esperan: number }> {
  const lista = await deps.repo.porEstado(["programado"]);
  const { enviar, vencidos, esperan } = clasificar(lista, Date.parse(deps.hoy), { modo: deps.modo ?? "auto", soloId: deps.soloId });
  const r = { enviados: 0, vencidos: vencidos.length, errores: [] as string[], esperan: esperan.length };
  for (const b of enviar) {
    try {
      const mensajeId = await deps.enviar({ from: remitente, to: b.para, cc: b.cc, subject: b.asunto, text: b.texto, inReplyTo: b.inReplyTo ?? undefined, idempotencyKey: `borrador-${b.id}` }); // REQ-11053
      await deps.repo.guardar(b.id, { estado: "enviado", mensajeId, enviadoEn: deps.hoy, updatedAt: deps.hoy });
      r.enviados++;
      // REQ-11291: el siguiente correo responde a este (Message-ID real), con la cadena de References acumulada. Ya salió:
      // si no se puede guardar, se registra y no se marca error.
      await deps.guardarHilo?.(b.proveedorId, encadenar(b.inReplyTo, mensajeId), deps.hoy).catch((e) => deps.log?.(`[borradores] hilo de ${b.proveedorId}: ${(e as Error).message}`));
      // REQ-11296
      await deps.anotar?.(b.proveedorId, { fecha: deps.hoy, fuente: `${codigoBorrador(b.id)} ${mensajeId}`, resumen: `${deps.soloId ? "Borrador aprobado por el PO y enviado" : "Borrador enviado a su hora"} (${b.tipo}): «${b.asunto}»` }).catch(() => false);
    } catch (e) {
      const nota = (e as Error).message.slice(0, 300);
      await deps.repo.guardar(b.id, { estado: "error", nota, updatedAt: deps.hoy });
      r.errores.push(`${b.id}: ${nota}`);
    }
  }
  for (const b of vencidos) await deps.repo.guardar(b.id, { estado: "vencido", nota: "venció hace más de 6 h sin enviarse (el cron no corrió); revísalo", updatedAt: deps.hoy });
  return r;
}

/** REQ-10693: el PO cancela, edita o manda ya un borrador desde /admin/borradores. */
export async function accionDelPO(id: string, a: Accion, deps: Pick<DepsBorradores, "repo" | "hoy" | "anotar">, quien?: string): Promise<{ ok: true; borrador: Borrador } | { ok: false; motivo: string }> {
  const b = await deps.repo.porId(id);
  if (!b) return { ok: false, motivo: "no existe" };
  const r = aplicarAccion(b, a, deps.hoy, quien);
  if (!r.ok) return r;
  await deps.repo.guardar(id, r.cambios);
  // REQ-11296: un borrador cancelado (recordatorio u otro) queda en la bitácora del expediente.
  if (a.accion === "cancelar") await deps.anotar?.(b.proveedorId, { fecha: deps.hoy, fuente: codigoBorrador(b.id), resumen: `Borrador de ${b.tipo} cancelado por ${quien ?? "el PO"}: «${b.asunto}»` }).catch(() => false);
  return { ok: true, borrador: { ...b, ...r.cambios } };
}

/**
 * REQ-11156: Adri contesta por WhatsApp «sí B-…» (sale ese borrador, solo ese) o «no B-…» (se cancela). Solo en modo
 * «whatsapp»; en otro modo no hace nada. Devuelve el texto que Mila le contesta a Adri.
 */
export async function aprobarPorWhatsApp(texto: string, deps: DepsBorradores, remitente: string): Promise<{ ok: boolean; respuesta: string }> {
  if (deps.modo !== "whatsapp") return { ok: false, respuesta: "La aprobación por WhatsApp está apagada; usa el panel de borradores." };
  const cmd = leerComandoBorrador(texto);
  if (!cmd) return { ok: false, respuesta: "No entendí. Escribe «sí B-XXXXXX» para enviarlo o «no B-XXXXXX» para no mandarlo." };
  const hallado = buscarPorCodigo(await deps.repo.porEstado(["programado"]), cmd.codigo);
  if (!hallado.ok) return { ok: false, respuesta: hallado.motivo };
  const b = hallado.borrador;
  if (cmd.accion === "cancelar") {
    const r = await accionDelPO(b.id, { accion: "cancelar", motivo: "no aprobado por el PO (WhatsApp)" }, deps, "PO (WhatsApp)");
    return r.ok ? { ok: true, respuesta: `Listo, ${cmd.codigo} no se manda.` } : { ok: false, respuesta: `No pude cancelarlo: ${r.motivo}.` };
  }
  // REQ-11251: lo que rompe el método no sale ni con el «sí» (Adri lo edita en el panel primero).
  // REQ-11302: tampoco sale si algún destinatario no es canal autorizado para su proceso según el expediente.
  const exp = deps.expediente ? await deps.expediente(b.proveedorId).catch(() => "error" as const) : null;
  const canal = canalAutorizado({ expediente: exp, proceso: procesoDeTipo(b.tipo), para: b.para, cc: b.cc });
  const bloqueos = [...revisarSeguimiento(b.texto), ...(canal.ok ? [] : canal.bloqueos)];
  if (bloqueos.length) return { ok: false, respuesta: `No lo mando: ${bloqueos.join("; ")}. Edítalo en el panel y vuelve a decirme.` };
  const r = await accionDelPO(b.id, { accion: "enviar_ahora" }, deps, "PO (WhatsApp)");
  if (!r.ok) return { ok: false, respuesta: `No pude mandarlo: ${r.motivo}.` };
  const salida = await enviarVencidos({ ...deps, soloId: b.id }, remitente);
  return salida.enviados === 1
    ? { ok: true, respuesta: `Enviado ${cmd.codigo} a ${b.para.join(", ")}.` }
    : { ok: false, respuesta: `No salió ${cmd.codigo}: ${salida.errores[0] ?? "error desconocido"}. Revísalo en el panel.` };
}

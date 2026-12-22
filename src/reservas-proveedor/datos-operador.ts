// I/O · REQ-11667 (ola 2 de REQ-11657): «Datos para el operador» en Mi cuenta. Solo el dueño del folio (correo de la
// sesión = correo de la solicitud) ve y manda los datos; se reenvían por el hilo de la reserva y solo se marca la fecha.
import type { Correo } from "@/proveedores/lib/correo";
import type { DatoReserva } from "./lib/config";
import { avisoDatosEnviados, correoDatos, faltantesParaViajero, validarDatos, viajerosDe } from "./lib/datos-operador";
import { folioReserva } from "./lib/solicitud";
import type { ReservasRepo, Solicitud } from "./repo";

/** Quién pide el formulario: el correo de su sesión o, en una pieza del carrito, la firma del enlace de su viaje (sin cuenta). */
export type Quien = string | { t: unknown };

export interface DepsDatosOperador {
  repo: Pick<ReservasRepo, "todasDe" | "cambiar" | "cliente" | "datosObligatorios">;
  enviar: (c: Correo) => Promise<string>;
  /** REQ-11732: la firma abre el viaje de esa pieza del carrito y la pieza sigue viva (ni quitada ni sin confirmar). */
  piezaAbierta(ref: string, t: unknown): Promise<boolean>;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  ahora: Date;
  log?: (m: string) => void;
}

export interface Pendiente { solicitud: Solicitud; faltantes: DatoReserva[]; viajeros: number }

async function esTitular(ref: string, quien: Quien, d: Pick<DepsDatosOperador, "repo" | "piezaAbierta">): Promise<boolean> {
  if (typeof quien !== "string") return d.piezaAbierta(ref, quien.t); // REQ-11732
  const email = quien.trim().toLowerCase();
  return !!email && (await d.repo.cliente(ref))?.email.trim().toLowerCase() === email;
}

// REQ-11667 REQ-11732 REQ-11770
export async function datosPendientes(ref: string, quien: Quien, d: Pick<DepsDatosOperador, "repo" | "piezaAbierta">): Promise<Pendiente | null> {
  if (!(await esTitular(ref, quien, d))) return null;
  for (const s of await d.repo.todasDe(ref)) {
    const faltantes = faltantesParaViajero(await d.repo.datosObligatorios(s.proveedorId), s);
    if (faltantes.length) return { solicitud: s, faltantes, viajeros: viajerosDe(await d.repo.cliente(ref)) };
  }
  return null;
}

export type ResultadoDatos = "ok" | "no_encontrada" | "invalido" | "error";

// REQ-11667
export async function enviarDatosOperador(ref: string, quien: Quien, form: Record<string, unknown>, d: DepsDatosOperador): Promise<{ r: ResultadoDatos; campo?: DatoReserva | "consentimiento" }> {
  const p = await datosPendientes(ref, quien, d);
  if (!p) return { r: "no_encontrada" };
  const s = p.solicitud;
  const v = validarDatos(p.faltantes, form, { viajeros: p.viajeros, idioma: s.detalle.idioma === "en" ? "en" : "es" });
  if (!v.ok) return { r: "invalido", campo: v.campo };
  const folio = folioReserva(s.ref);
  const c = correoDatos({ proveedorId: s.proveedorId, saludo: s.detalle.saludo ?? null, trato: s.detalle.trato === "tu" ? "tu" : "usted", para: s.detalle.para ?? [], cc: s.detalle.cc ?? [],
    folio, viaje: s.detalle.viaje ?? "", idioma: s.detalle.idioma === "en" ? "en" : "es", messageId: s.messageId, datos: v.datos });
  if (!c) return { r: "error" };
  try {
    await d.enviar(c);
  } catch (e) {
    d.log?.(`[reserva-proveedor] datos ${s.ref}: ${(e as Error).message}`);
    return { r: "error" };
  }
  const ahora = d.ahora.toISOString();
  await d.repo.cambiar(s.id, s.estado, { detalle: { ...s.detalle, datosEnviadosAt: ahora } }, ahora);
  const a = avisoDatosEnviados({ folio, proveedor: s.detalle.proveedor ?? s.proveedorId, viaje: s.detalle.viaje ?? "" }, p.faltantes);
  await d.avisarPO(a.asunto, a.texto).catch((e) => d.log?.(`[reserva-proveedor] aviso al PO: ${(e as Error).message}`));
  return { r: "ok" };
}

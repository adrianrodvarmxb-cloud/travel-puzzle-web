// I/O · REQ-11667 (ola 2 de REQ-11657): «Datos para el operador» en Mi cuenta. Solo el dueño del folio (correo de la
// sesión = correo de la solicitud) ve y manda los datos; se reenvían por el hilo de la reserva y solo se marca la fecha.
import type { Correo } from "@/proveedores/lib/correo";
import type { DatoReserva } from "./lib/config";
import { avisoDatosEnviados, correoDatos, faltantesParaViajero, validarDatos } from "./lib/datos-operador";
import { folioReserva } from "./lib/solicitud";
import type { ReservasRepo, Solicitud } from "./repo";

export interface DepsDatosOperador {
  repo: Pick<ReservasRepo, "todasDe" | "cambiar" | "cliente" | "datosObligatorios">;
  enviar: (c: Correo) => Promise<string>;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  ahora: Date;
  log?: (m: string) => void;
}

export interface Pendiente { solicitud: Solicitud; faltantes: DatoReserva[] }

// REQ-11667
export async function datosPendientes(ref: string, email: string, d: Pick<DepsDatosOperador, "repo">): Promise<Pendiente | null> {
  const c = await d.repo.cliente(ref);
  if (!c || !email.trim() || c.email.trim().toLowerCase() !== email.trim().toLowerCase()) return null;
  for (const s of await d.repo.todasDe(ref)) {
    const faltantes = faltantesParaViajero(await d.repo.datosObligatorios(s.proveedorId), s);
    if (faltantes.length) return { solicitud: s, faltantes };
  }
  return null;
}

export type ResultadoDatos = "ok" | "no_encontrada" | "invalido" | "error";

// REQ-11667
export async function enviarDatosOperador(ref: string, email: string, form: Record<string, unknown>, d: DepsDatosOperador): Promise<{ r: ResultadoDatos; campo?: DatoReserva | "consentimiento" }> {
  const p = await datosPendientes(ref, email, d);
  if (!p) return { r: "no_encontrada" };
  const v = validarDatos(p.faltantes, form);
  if (!v.ok) return { r: "invalido", campo: v.campo };
  const s = p.solicitud;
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

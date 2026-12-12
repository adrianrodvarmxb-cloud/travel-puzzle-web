// I/O · REQ-11317, REQ-11318 y REQ-11319 (plan REQ-11153, PR 4; gate C firmado, gate D con la opción recomendada):
// - resolverDinero: con la solicitud ya resuelta, cobra (settleHold con confirmadoPorEnlace, sin tope) o libera
//   (settleHold release) solo si el proveedor tiene cobroAuto=1; con 0 (los 8 hoy) no mueve nada. Sin reintentos: un
//   error vuelve como resultado para el aviso al PO.
// - avisarCliente: le avisa a Mila (POST /api/avisos/reserva) y, si no lo mandó (fuera de la ventana de 24 h o falla),
//   le manda al cliente el correo equivalente. Nunca tumba el flujo.
// Todo llega por parámetro (DIP).
import type { SettleInput } from "@/payments/settle";
import { decidirDinero, interpretarSettle, LIBERAR_AL_INSTANTE, type Evento, type Liquidacion, type ResultadoDinero } from "./lib/dinero";
import type { AlternativasCorreo } from "@/acompanamiento/lib/alternativas";
import { correoRespaldo, cuerpoAvisoMila, necesitaCorreo, type CuerpoAvisoMila, type DatosAviso, type EstadoAviso } from "./lib/aviso-cliente";
import type { Cliente, Solicitud } from "./repo";

type Mail = { to: string; subject: string; html: string; text: string };

export interface DepsAvisoCliente {
  cliente(ref: string): Promise<Cliente | null>;
  /** POST a Mila; devuelve su JSON ({ enviado, motivo }). undefined si no hay URL de Mila. Lanza si responde ≠ 2xx. */
  mila?: (c: CuerpoAvisoMila) => Promise<unknown>;
  correo(m: Mail): Promise<unknown>;
  logoUrl: string;
  log?: (m: string) => void;
  /** REQ-11360: alternativas para el correo de «no hubo lugar»; opcional. */
  alternativas?(ref: string): Promise<AlternativasCorreo | null>;
}

export interface DepsResolucion {
  cobroAuto(proveedorId: string): Promise<boolean>;
  settle(i: SettleInput): Promise<Liquidacion>;
  cliente: DepsAvisoCliente;
  /** Gate D: por omisión la constante pura LIBERAR_AL_INSTANTE. */
  liberarAlInstante?: boolean;
  log?: (m: string) => void;
}

const MOTIVO_LIBERAR = { rechazada: "El proveedor no tiene lugar («No hay lugar» en su enlace)", vencida: "Venció sin confirmación válida del proveedor" } as const;

// REQ-11317, REQ-11318
export async function resolverDinero(s: Solicitud, e: Evento, d: DepsResolucion): Promise<ResultadoDinero> {
  let auto = false;
  try { auto = await d.cobroAuto(s.proveedorId); } catch (x) { d.log?.(`[reserva-proveedor] cobroAuto ${s.ref}: ${(x as Error).message}`); }
  const accion = decidirDinero(e, auto, d.liberarAlInstante ?? LIBERAR_AL_INSTANTE);
  if (accion === "manual_cobrar") return { tipo: "manual", accion: "cobrar" };
  if (accion === "manual_liberar") return { tipo: "manual", accion: "liberar" };
  const input: SettleInput = accion === "capturar"
    ? { ref: s.ref, action: "capture", confirmadoPorEnlace: { numero: s.confirmacionProveedor ?? "" } }
    : { ref: s.ref, action: "release", reason: MOTIVO_LIBERAR[e.estado === "vencida" ? "vencida" : "rechazada"] };
  try {
    return interpretarSettle(accion, await d.settle(input));
  } catch (x) {
    return { tipo: "error", accion: accion === "capturar" ? "cobrar" : "liberar", motivo: (x as Error).message.slice(0, 200) };
  }
}

export type ResultadoAvisoCliente = "mila" | "correo" | "sin_cliente" | "sin_canal" | "error";

// REQ-11319
export async function avisarCliente(s: Solicitud, estado: EstadoAviso, extra: Pick<DatosAviso, "plazoHoras" | "cobrado" | "liberada">, d: DepsAvisoCliente): Promise<ResultadoAvisoCliente> {
  const log = (m: string) => d.log?.(`[reserva-proveedor] aviso al cliente ${s.ref}: ${m}`);
  try {
    const c = await d.cliente(s.ref);
    if (!c) return "sin_cliente";
    const a: DatosAviso = {
      estado, folio: s.ref, telefono: c.telefono, idioma: c.idioma, nombre: c.nombre, email: c.email,
      viaje: s.detalle.viaje ?? "", slug: c.slug, fecha: s.detalle.fecha, hora: s.detalle.hora, personas: s.detalle.personas, destino: c.destino,
      confirmacion: estado === "confirmada" ? s.confirmacionProveedor : null, puntoEncuentro: estado === "confirmada" ? s.detalle.puntoEncuentro : null, ...extra,
    };
    const cuerpo = d.mila ? cuerpoAvisoMila(a) : null;
    if (cuerpo) {
      try {
        const r = await d.mila!(cuerpo);
        if (!necesitaCorreo(r)) return "mila";
        log(`Mila no lo mandó (${String((r as { motivo?: unknown } | null)?.motivo ?? "sin motivo")}); va el correo`);
      } catch (x) { log(`Mila falló (${(x as Error).message}); va el correo`); }
    }
    // REQ-11360
    if ((estado === "rechazada" || estado === "vencida") && !extra.liberada && d.alternativas) a.alternativas = await d.alternativas(s.ref).catch(() => null);
    const m = correoRespaldo(a, d.logoUrl);
    if (!m) return "sin_canal";
    await d.correo(m);
    return "correo";
  } catch (x) {
    log((x as Error).message);
    return "error";
  }
}

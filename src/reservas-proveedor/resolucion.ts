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
import type { Cliente, ReservasRepo, Solicitud } from "./repo";
import { seCierraAlCobrar } from "./lib/estado";
import { lineaCancelacion, listaDe, politicaEnTexto, type DatosVoucher } from "./lib/voucher";
import { emergenciaDe } from "./lib/config-inicial";
import type { DatoReserva } from "./lib/config";
import { faltantesParaViajero, rutaDatos } from "./lib/datos-operador";
import { fechaLimiteRetencion } from "./lib/plazo-cliente";

// REQ-11372, REQ-11377: el comprobante con lo que el operador confirmó y lo que el cliente aceptó en la ficha.
function voucherDe(s: Solicitud, c: Cliente, siteUrl: string): DatosVoucher {
  return {
    folio: s.ref, numeroOperador: s.confirmacionProveedor ?? "", operador: s.detalle.proveedor ?? null, viaje: s.detalle.viaje ?? "",
    fecha: s.detalle.fecha ?? "", hora: s.detalle.hora ?? null, punto: s.detalle.puntoEncuentro ?? null,
    titular: `${c.nombre} ${c.apellido ?? ""}`.trim(), adultos: c.adultos ?? 0, menores: c.menores ?? 0, infantes: c.infantes ?? 0,
    incluye: listaDe(c.incluye), noIncluye: listaDe(c.excluye), politica: [...politicaEnTexto(c.cancelacion, c.idioma), ...lineaCancelacion(s.detalle.cancelacion, c.idioma)], // REQ-12390
    emergencia: s.detalle.emergencia ?? emergenciaDe(s.proveedorId), siteUrl, // REQ-11872
  };
}

type Mail = { to: string; subject: string; html: string; text: string };

export interface DepsAvisoCliente {
  cliente(ref: string): Promise<Cliente | null>;
  /** POST a Mila; devuelve su JSON ({ enviado, motivo }). undefined si no hay URL de Mila. Lanza si responde ≠ 2xx. */
  mila?: (c: CuerpoAvisoMila) => Promise<unknown>;
  correo(m: Mail): Promise<unknown>;
  /** REQ-12520: aviso en el teléfono cuando el operador contesta; nunca lanza. */
  push?(email: string): Promise<void>;
  logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila del correo de respaldo. */
  whatsapp?: string;
  log?: (m: string) => void;
  /** REQ-11383: solo Mila (sin correo de respaldo): el evento ya tuvo su correo («Tu tarjeta está retenida» con el plazo). */
  soloMila?: boolean;
  /** REQ-11371: datos de la agencia (primer párrafo de /terminos) y URL del sitio para la constancia y el pie legal. */
  empresa?: string;
  siteUrl?: string;
  /** REQ-11360: alternativas para el correo de «no hubo lugar»; opcional. */
  alternativas?(ref: string): Promise<AlternativasCorreo | null>;
  /** REQ-11895: datos que exige el convenio del proveedor, para pedírselos al viajero en «¡Confirmado!». */
  datosObligatorios?(proveedorId: string): Promise<DatoReserva[]>;
  /** REQ-12495: enlace del itinerario para «¡Confirmado!»; opcional. */
  itinerario?(ref: string): Promise<string | null>;
}

export interface DepsResolucion {
  cobroAuto(proveedorId: string): Promise<boolean>;
  settle(i: SettleInput): Promise<Liquidacion>;
  cliente: DepsAvisoCliente;
  /** Gate D: por omisión la constante pura LIBERAR_AL_INSTANTE. */
  liberarAlInstante?: boolean;
  log?: (m: string) => void;
  /**
   * REQ-11701: una pieza del carrito no tiene retención que cobrar o liberar; si la solicitud es de una, aquí se resuelve
   * (cobro al confirmar, o «no confirmada» sin cobro). null = no es una pieza: sigue el flujo de la retención.
   */
  pieza?(s: Solicitud, e: Evento, cobroAuto: boolean): Promise<ResultadoDinero | null>;
}

const MOTIVO_LIBERAR = { rechazada: "El proveedor no tiene lugar («No hay lugar» en su enlace)", vencida: "Venció sin confirmación válida del proveedor" } as const;

// REQ-11317, REQ-11318
export async function resolverDinero(s: Solicitud, e: Evento, d: DepsResolucion): Promise<ResultadoDinero> {
  let auto = false;
  try { auto = await d.cobroAuto(s.proveedorId); } catch (x) { d.log?.(`[reserva-proveedor] cobroAuto ${s.ref}: ${(x as Error).message}`); }
  if (d.pieza) { // REQ-11701
    try { const r = await d.pieza(s, e, auto); if (r) return r; }
    catch (x) { return { tipo: "error", accion: e.estado === "confirmada" ? "cobrar" : "liberar", motivo: (x as Error).message.slice(0, 200) }; }
  }
  const accion = decidirDinero(e, auto, d.liberarAlInstante ?? LIBERAR_AL_INSTANTE);
  if (accion === "manual_cobrar") return { tipo: "manual", accion: "cobrar" };
  if (accion === "manual_liberar") return { tipo: "manual", accion: "liberar" };
  const input: SettleInput = accion === "capturar"
    // REQ-11371: el «Recibimos tu pago… tu asesor» genérico no sale: el único correo es «¡Confirmado y pagado!» (avisarCliente).
    ? { ref: s.ref, action: "capture", confirmadoPorEnlace: { numero: s.confirmacionProveedor ?? "" }, silenciarCliente: true }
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
    if (["confirmada", "rechazada", "vencida"].includes(estado)) await d.push?.(c.email); // REQ-12520
    const site = (d.siteUrl ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "");
    const a: DatosAviso = {
      estado, folio: s.ref, telefono: c.telefono, idioma: c.idioma, nombre: c.nombre, email: c.email,
      viaje: s.detalle.viaje ?? "", slug: c.slug, fecha: s.detalle.fecha, hora: s.detalle.hora, personas: s.detalle.personas, destino: c.destino,
      confirmacion: estado === "confirmada" ? s.confirmacionProveedor : null, puntoEncuentro: estado === "confirmada" ? s.detalle.puntoEncuentro : null,
      // REQ-11371, REQ-11380: lo retenido y el día en que vence la retención (la solicitud nace al retener).
      centavos: c.centavos ?? null, limiteRetencion: fechaLimiteRetencion(s.createdAt, c.idioma), empresa: d.empresa ?? null, siteUrl: site,
      voucher: estado === "confirmada" && s.confirmacionProveedor ? voucherDe(s, c, site) : null, // REQ-11372
      operador: s.detalle.proveedor ?? null, // REQ-10794
      whatsapp: d.whatsapp ?? null, // REQ-11178 REQ-11389
      ...extra,
    };
    const cuerpo = d.mila ? cuerpoAvisoMila(a) : null;
    if (cuerpo) {
      try {
        const r = await d.mila!(cuerpo);
        // REQ-11372: la confirmación siempre lleva además su correo con el comprobante (el voucher no va por WhatsApp).
        if (!necesitaCorreo(r) && estado !== "confirmada") return "mila";
        if (!necesitaCorreo(r) && estado === "confirmada") log("Mila lo mandó; va además el correo con el comprobante");
        else log(`Mila no lo mandó (${String((r as { motivo?: unknown } | null)?.motivo ?? "sin motivo")}); va el correo`);
      } catch (x) { log(`Mila falló (${(x as Error).message}); va el correo`); }
    }
    if (d.soloMila) return "sin_canal"; // REQ-11383
    // REQ-11360
    if ((estado === "rechazada" || estado === "vencida") && !extra.liberada && d.alternativas) a.alternativas = await d.alternativas(s.ref).catch(() => null);
    // REQ-11895: si la lectura falla, el correo sale igual, sin el botón (sigue en «Mis reservas»).
    if (estado === "confirmada" && d.datosObligatorios) {
      a.datosFaltan = await d.datosObligatorios(s.proveedorId).then((k) => faltantesParaViajero(k, s)).catch((x) => { log(`datos que faltan: ${(x as Error).message}`); return []; });
      a.datosHref = `${site}${rutaDatos(s.ref, { idioma: c.idioma })}`; // el formulario abre en el idioma de la compra
    }
    if (estado === "confirmada" && d.itinerario) a.itinerarioHref = await d.itinerario(s.ref).catch(() => null); // REQ-12495
    const m = correoRespaldo(a, d.logoUrl);
    if (!m) return "sin_canal";
    await d.correo(m);
    return "correo";
  } catch (x) {
    log((x as Error).message);
    return "error";
  }
}

/**
 * REQ-12390: el PO cobró desde el panel una reserva que el operador ya había confirmado con su número y que esperaba
 * revisión (p. ej. el importe de cancelación de Gran Lujo): pasa a 'confirmada' y el viajero recibe su comprobante.
 * true = el viajero ya tiene su correo (no mandar el genérico de pago).
 */
export async function confirmarAlCobrar(ref: string, d: { repo: Pick<ReservasRepo, "todasDe" | "cambiar">; ahora: Date; cliente: DepsAvisoCliente }): Promise<boolean> {
  const s = (await d.repo.todasDe(ref))[0];
  if (!s || !seCierraAlCobrar(s)) return false;
  if (!(await d.repo.cambiar(s.id, "revision", { estado: "confirmada" }, d.ahora.toISOString()))) return false;
  return (await avisarCliente({ ...s, estado: "confirmada" }, "confirmada", { cobrado: true }, d.cliente)) === "correo";
}

/**
 * Puro · frente #1206 (acompañamiento con y sin API). Lo que Mila necesita saber del lado del proveedor:
 * - REQ-11350: la política de los tours de catálogo (Tangol: TripRequest.tripId apunta a Tour, no a Trip), con la misma
 *   regla que la ficha (REQ-10655: horas estructuradas de las opciones o «hasta N h» del texto).
 * - REQ-11351: la política vigente: convenio (ProveedorConfig.terminos con tramos) > ficha (Trip.cancellation) > tour.
 * - REQ-11353: el estado de la solicitud al proveedor (ReservaSolicitud) en palabras del cliente: enviada, confirmada,
 *   sin lugar, vencida, cancelada, cambio de fecha pedido; con número del proveedor, fecha límite y punto de encuentro.
 * - REQ-11355: los boletos guardados en OctoBooking.delivery (Big Bus/OCTO) en el modelo común de pases.
 * - REQ-11354: las reservas de FREETOUR del titular con su liga de autogestión (/reserva/[token]).
 */
import { politicaConRespaldo, type CancellationPolicy } from "@/trips/lib/cancel-policy";
import { cancellationSchema } from "@/trips/schemas/trip";
import { plazoTangol, politicaTangol } from "@/tangol/lib/cancelacion-respaldo"; // REQ-11835
import { singleCancellation } from "@/ficha/lib/cancellation";
import { cancellationHours } from "@/tours/lib/practical-info";
import { corteParaCliente } from "@/reservas-proveedor/lib/plazo-cliente";
import { pasesOcto } from "@/octo/lib/pases";
import type { Delivery } from "@/octo/lib/booking-flow";
import { hayPases, normalizarEntrega, type EntregaPases } from "@/booking/lib/pases";
import { mismoTelefono } from "./cliente";
import type { FuentePolitica } from "./gestion";

const json = (v: unknown): unknown => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return null; } };

/** La política que el cliente ve en la ficha del viaje (colchón y ajustes del acuerdo), no la fila cruda; null si no se puede leer. */
// REQ-11835
export function politicaDeFicha(raw: unknown, ids: { tripId: string; agencyId: string | null | undefined }): CancellationPolicy | null {
  const p = cancellationSchema.safeParse(raw);
  return p.success ? politicaConRespaldo(p.data, ids) : null;
}

// REQ-11350
export function politicaDeTour(row: { availabilityRules?: unknown; cancellationPolicy?: unknown; providerId?: unknown; externalId?: unknown } | null | undefined): { politica: CancellationPolicy | null; texto: string | null } {
  if (!row) return { politica: null, texto: null };
  const texto = typeof row.cancellationPolicy === "string" && row.cancellationPolicy.trim() ? row.cancellationPolicy.trim() : null;
  // REQ-11835: en Tangol, la nota del operador o el plazo más estricto, como en su ficha.
  const tangol = row.providerId === "tangol" ? Number(row.externalId) : null;
  const nota = tangol === null ? null : politicaTangol(tangol);
  if (nota) return { politica: nota, texto };
  const { hours: horas } = singleCancellation({ structuredHours: cancellationHours(json(row.availabilityRules)), text: texto });
  const hours = horas && tangol !== null ? plazoTangol(tangol, horas) : horas;
  if (!hours) return { politica: null, texto };
  const politica: CancellationPolicy = hours === 24 ? { type: "standard", tiers: [] } : { type: "custom", tiers: [{ daysBefore: hours / 24, refundPct: 100 }] };
  return { politica, texto };
}

export interface TerminosProveedor { cancelacion: string; cambios: string; politica?: CancellationPolicy }

// REQ-11351
export function politicaVigente(p: { convenio?: TerminosProveedor | null; ficha?: CancellationPolicy | null; tour?: CancellationPolicy | null }): { politica: CancellationPolicy | null; fuente: FuentePolitica | null; terminosConvenio: { cancelacion: string; cambios: string } | null } {
  const terminosConvenio = p.convenio ? { cancelacion: p.convenio.cancelacion, cambios: p.convenio.cambios } : null;
  if (p.convenio?.politica && !p.ficha?.conditional /* REQ-11835: caso por caso, sin los tramos generales */) return { politica: p.convenio.politica, fuente: "convenio", terminosConvenio };
  if (p.ficha) return { politica: p.ficha, fuente: "ficha", terminosConvenio };
  if (p.tour) return { politica: p.tour, fuente: "tour", terminosConvenio };
  return { politica: null, fuente: null, terminosConvenio };
}

/** Lo mínimo de una fila de ReservaSolicitud que se lee aquí (sin importar de la raíz del dominio). */
export interface FilaSolicitudProveedor {
  proveedorId: string; estado: string; corteAt: string | null; confirmacionProveedor: string | null; createdAt: string;
  detalle: { fecha?: string; hora?: string | null; puntoEncuentro?: string | null; canceladaPorCliente?: string; reemplazadaPorCambio?: string;
    cambioDeFecha?: { desde: string; desdeHora?: string | null } };
}

const ESTADO: Record<string, string> = {
  pendiente_aprobacion: "por enviar al operador",
  enviada: "enviada al operador; esperando su respuesta",
  recordada: "enviada al operador; esperando su respuesta",
  revision: "el operador respondió; el equipo lo está revisando",
  confirmada: "confirmada por el operador",
  rechazada: "sin lugar: el operador no tiene disponibilidad",
  vencida: "vencida: el operador no respondió a tiempo",
};

const etiqueta = (f: FilaSolicitudProveedor) =>
  f.detalle.canceladaPorCliente ? "cancelada por el viajero" : f.detalle.reemplazadaPorCambio ? "sin efecto: se pidió otra fecha" : ESTADO[f.estado] ?? f.estado;

/** Fecha límite en hora del centro de México, sin depender del idioma del servidor (INC-001). */
export function horaMexico(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t - 6 * 3600_000); // CDMX: UTC-6 todo el año desde 2022
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} (hora del centro de México)`;
}

const ABIERTA = new Set(["pendiente_aprobacion", "enviada", "recordada", "revision"]);

// REQ-11353
export function estadoConProveedor(filas: FilaSolicitudProveedor[]) {
  if (!filas.length) return null;
  const orden = [...filas].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const ultima = orden[0];
  const cambio = ultima.detalle.cambioDeFecha ? ultima : null;
  const base = cambio ? orden.find((f) => !f.detalle.cambioDeFecha && f.estado === "confirmada") ?? null : ultima;
  const una = (f: FilaSolicitudProveedor) => ({
    estado: etiqueta(f),
    ...(f.estado === "confirmada" && f.confirmacionProveedor && !f.detalle.canceladaPorCliente && { numeroDelOperador: f.confirmacionProveedor }),
    ...(ABIERTA.has(f.estado) && f.corteAt && !f.detalle.canceladaPorCliente && !f.detalle.reemplazadaPorCambio && { respondeAMasTardar: horaMexico(corteParaCliente(f)!) }),
    ...(f.estado === "confirmada" && f.detalle.puntoEncuentro && { puntoDeEncuentro: f.detalle.puntoEncuentro }),
  });
  return {
    ...(base ? una(base) : { estado: "sin reserva previa confirmada" }),
    ...(cambio && { cambioDeFecha: { fechaPedida: `${cambio.detalle.fecha ?? ""}${cambio.detalle.hora ? ` ${cambio.detalle.hora}` : ""}`,
      fechaOriginal: `${cambio.detalle.cambioDeFecha!.desde}${cambio.detalle.cambioDeFecha!.desdeHora ? ` ${cambio.detalle.cambioDeFecha!.desdeHora}` : ""}`, ...una(cambio),
      regla: "La fecha original se conserva hasta que el operador confirme la nueva; si no hay lugar, se queda en la original." } }),
  };
}

/** REQ-11187 · TourCMS (Extime) ya guarda los pases traducidos; si no trae códigos, queda el voucher del operador. */
function pasesGuardados(d: { pases?: unknown; voucherUrl?: unknown }, servicio: string): EntregaPases | null {
  const guardados = (d.pases as Partial<EntregaPases> | null | undefined)?.servicios;
  const e = normalizarEntrega("Extime", Array.isArray(guardados) ? guardados : []);
  if (hayPases(e)) return e;
  const voucher = normalizarEntrega("Extime", [{ servicio, enlaces: [{ url: d.voucherUrl, formato: "html" }] }]);
  return hayPases(voucher) ? voucher : null;
}

// REQ-11355
export function pasesDeReservaApi(fila: { provider: string; status: string; delivery: string | null } | null | undefined, servicio: string): EntregaPases | null {
  if (!fila || String(fila.status).toUpperCase() !== "CONFIRMED" || !fila.delivery) return null;
  const d = json(fila.delivery) as (Partial<Delivery> & { pases?: unknown; voucherUrl?: unknown }) | null;
  if (fila.provider === "extime-tourcms") return d ? pasesGuardados(d, servicio) : null;
  if (!d || !Array.isArray(d.items)) return null;
  const items = d.items.filter((i) => i && typeof i === "object").map((i) => ({ kind: i.kind === "ticket" ? "ticket" as const : "voucher" as const,
    qr: typeof i.qr === "string" ? i.qr : null, pdfUrl: typeof i.pdfUrl === "string" ? i.pdfUrl : null }));
  const e = pasesOcto({ supplierReference: typeof d.supplierReference === "string" ? d.supplierReference : null, items }, servicio, fila.provider === "bigbus-octo" ? "Big Bus" : fila.provider);
  return e.servicios.length ? e : null;
}

export interface FilaFreetour {
  refNumber: string; email: string; phone: string | null; eventDate: string | null; adults: number; children: number; status: string;
  manageToken: string; paymentStatus: string | null; title: string | null; puntoDeEncuentro: string | null;
}

/** REQ-11354: solo las del titular: mismo teléfono, mismo correo verificado o número de reserva + correo. */
export function freetourDelTitular(filas: FilaFreetour[], q: { telefono?: string; folio?: string; correo?: string; correosVerificados?: string[] }): FilaFreetour[] {
  const correos = new Set((q.correosVerificados ?? []).map((c) => c.trim().toLowerCase()).filter(Boolean));
  const folio = (q.folio ?? "").trim().toUpperCase(), correo = (q.correo ?? "").trim().toLowerCase();
  return filas.filter((f) => (folio && correo && f.refNumber.toUpperCase() === folio && f.email.trim().toLowerCase() === correo)
    || (q.telefono && f.phone && mismoTelefono(q.telefono, f.phone)) || correos.has(f.email.trim().toLowerCase()));
}

const ESTADO_FT: Record<string, string> = { active: "confirmada", canceled: "cancelada", cancelled: "cancelada", cancel_requested: "cancelación en trámite", rejected: "rechazada por el guía", pending_payment: "pendiente de pago", unpaid: "pendiente de pago" };

// REQ-11354: lo que Mila puede decir; la cancelación y el cambio los hace el titular en su liga (interfaz de FREETOUR A3).
export function resumenFreetour(f: FilaFreetour, siteUrl: string) {
  return {
    folio: f.refNumber, viaje: f.title ?? "Free tour", tipo: "freetour",
    estado: ESTADO_FT[f.status] ?? f.status, fecha: f.eventDate ?? "",
    personas: [f.adults && `${f.adults} adulto${f.adults === 1 ? "" : "s"}`, f.children && `${f.children} niño${f.children === 1 ? "" : "s"}`].filter(Boolean).join(", "),
    ...(f.puntoDeEncuentro && { puntoDeEncuentro: f.puntoDeEncuentro }),
    ...(f.paymentStatus && { pago: f.paymentStatus === "paid" ? "pagado" : f.paymentStatus === "pending" ? "pendiente de pago" : f.paymentStatus }),
    ligaDeAutogestion: `${siteUrl.replace(/\/+$/, "")}/reserva/${encodeURIComponent(f.manageToken)}`,
    comoCambiarOCancelar: "El titular lo hace en su liga de autogestión (ver, modificar o cancelar). Cancelación: free tour sin costo hasta el último momento; tour de pago, gratis con reembolso hasta 24 h antes.",
  };
}

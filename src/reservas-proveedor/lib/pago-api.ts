// Puro · REQ-11923: pago a los proveedores por API (Extime por TourCMS, Big Bus por OCTO). Las dos vías que se negocian,
// sin API de pago al proveedor en OCTO ni TourCMS para un agente (se paga fuera); el monto sale de la reserva por API. Apagadas hasta que se elija según lo que firmen: 'tarjeta' (aviso por reserva; Extime propone pagar en 24 h) o
// 'semanal' (factura semanal; Extime, saldo máximo de 1 000 €). Sin portal B2B. El agente nunca paga; ningún monto se escribe en el repo.
import { altaDe } from "@/proveedores/lib/publicacion";

export type ModoPagoApi = "tarjeta" | "semanal";

export const PROVEEDORES_API = [
  { id: "extime-travel", provider: "extime-tourcms", nombre: "Extime", env: "PAGO_EXTIME_MODO", tope: "1 000 €" },
  { id: "big-bus-tours", provider: "bigbus-octo", nombre: "Big Bus", env: "PAGO_BIGBUS_MODO", tope: null },
] as const;
export type ProveedorApi = (typeof PROVEEDORES_API)[number];

export const modoPagoApi = (v: string | undefined): ModoPagoApi | null => (v === "tarjeta" || v === "semanal" ? v : null);

const HORA = 3_600_000;
/** Corte semanal: lunes 15:00 UTC (9:00 CDMX). El cron corre una vez por hora. */
const esCorteSemanal = (a: Date) => a.getUTCDay() === 1 && a.getUTCHours() === 15;
const sql = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " "); // formato de CURRENT_TIMESTAMP

/**
 * Ventanas a revisar en esta corrida. 'tarjeta': la hora ya cerrada, y el lunes además el repaso de la semana (red por si
 * una corrida no salió). 'semanal': solo el lunes. shortcut: sin marca en la base; con una columna de «avisado» (migración)
 * el aviso por reserva no dependería de la hora.
 */
// REQ-11923
export function ventanasDePago(modo: ModoPagoApi, ahora: Date): { tipo: ModoPagoApi; desde: string; hasta: string }[] {
  const hasta = Math.floor(ahora.getTime() / HORA) * HORA;
  const out: { tipo: ModoPagoApi; desde: string; hasta: string }[] = [];
  if (modo === "tarjeta") out.push({ tipo: "tarjeta", desde: sql(hasta - HORA), hasta: sql(hasta) });
  if (esCorteSemanal(ahora)) out.push({ tipo: "semanal", desde: sql(hasta - 7 * 24 * HORA), hasta: sql(hasta) });
  return out;
}

export interface ReservaPorPagar { ref: string; uuid: string; supplierReference: string | null }

/** Lo que dice la API del proveedor: OCTO `pricing.net`; TourCMS Show Booking `balance` a cargo del agente. */
export interface Saldo { monto: number; moneda: string; vence?: string | null }

// REQ-11923
export function avisoPagoApi(p: ProveedorApi, modo: ModoPagoApi, tipo: ModoPagoApi, reservas: (ReservaPorPagar & { saldo: Saldo | null })[]): { asunto: string; texto: string } | null {
  if (!reservas.length) return null;
  const dinero = (m: number, c: string) => `${m.toFixed(2)} ${c}`;
  const lista = reservas.map((r) => `- ${r.ref}${r.supplierReference ? ` (${p.nombre}: ${r.supplierReference})` : ""}: ` +
    (r.saldo ? `${dinero(r.saldo.monto, r.saldo.moneda)}${r.saldo.vence ? `, vence ${r.saldo.vence}` : ""}` : "monto no disponible por API, ver factura")).join("\n");
  const totales = new Map<string, number>();
  for (const { saldo } of reservas) if (saldo) totales.set(saldo.moneda, (totales.get(saldo.moneda) ?? 0) + saldo.monto);
  const total = totales.size ? `\nTotal según la API: ${[...totales].map(([c, m]) => dinero(m, c)).join(" + ")}${reservas.some((r) => !r.saldo) ? " (incompleto)" : ""}.` : "";
  const repaso = modo === "tarjeta" && tipo === "semanal";
  const asunto = repaso ? `${p.nombre}: repaso semanal de pagos con tarjeta` : tipo === "semanal" ? `${p.nombre}: toca la factura semanal` : `${p.nombre}: paga con tarjeta`;
  const que = repaso ? "Revisa que cada una ya esté pagada con tarjeta."
    : tipo === "semanal" ? `Paga la factura semanal de estas reservas${p.tope ? ` (saldo pendiente máximo: ${p.tope})` : ""}.`
      : "Paga cada una con tarjeta por el enlace del proveedor en máximo 24 horas.";
  const sinFirma = altaDe(p.id)?.reservarYCobrar.convenioFirmado ? "" : "\nOJO: todavía no hay convenio firmado; confirma las condiciones antes de pagar.";
  return { asunto, texto: `Reservas confirmadas por API:\n${lista}${total}\n${que}${sinFirma}\nEl agente no paga nada.` };
}

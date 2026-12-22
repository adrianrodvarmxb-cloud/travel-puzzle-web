// Puro · REQ-11317 (gate C firmado, PO 11-12-2026 22:18 CDMX: «C y me notifica») y REQ-11318 (gate D firmado «B y luego
// A»: hoy B): qué hacer con lo retenido cuando la solicitud al proveedor se resuelve.
// - 'confirmada' por el enlace (número + datos iguales, lib/estado.confirmar()) y cobroAuto=1 → se captura SIN tope.
// - 'rechazada' por el enlace o 'vencida' por el barrido y cobroAuto=1 → se libera al instante solo en la fase A (LIBERAR_AL_INSTANTE).
// - cobroAuto=0 (los 8 proveedores hoy) → nada se mueve: solo aviso al PO para hacerlo desde el panel.
// - Un rechazo leído en un correo nunca libera solo: un correo es menos certero que el enlace.
import { formatMXN } from "@/payments/lib/email";
import type { Ref } from "./avisos";

/**
 * REQ-11318: gate D firmado por el PO (12-12-2026 04:19 UTC, «B y luego A»).
 * Fase B (hoy): false = ante rechazo o vencimiento NO se libera solo; el PO recibe el aviso y libera desde el panel
 * (si nadie lo hace, el barrido de retenciones la suelta antes del día 7, REQ-3484).
 * Fase A (después, con OK del PO): true = libera al instante con cobroAuto=1 y Mila ofrece alternativas.
 */
export const LIBERAR_AL_INSTANTE = false;

export type Evento =
  | { estado: "confirmada"; origen: "enlace" }
  | { estado: "rechazada"; origen: "enlace" | "correo" }
  | { estado: "vencida"; origen: "barrido" };

export type AccionDinero = "capturar" | "liberar" | "manual_cobrar" | "manual_liberar";

// REQ-11317, REQ-11318
// REQ-11474: con o sin convenio firmado, solo se captura lo retenido tras la confirmación del proveedor.
export function decidirDinero(e: Evento, cobroAuto: boolean, liberarAlInstante: boolean = LIBERAR_AL_INSTANTE): AccionDinero {
  if (e.estado === "confirmada") return e.origen === "enlace" && cobroAuto ? "capturar" : "manual_cobrar";
  if (e.origen === "correo") return "manual_liberar";
  return cobroAuto && liberarAlInstante ? "liberar" : "manual_liberar";
}

/** Lo que devuelve settleHold (src/payments/settle.ts), sin importar el módulo de I/O. */
export type Liquidacion =
  | { ok: true; result: "captured" | "released"; centavos: number; duplicate?: true }
  | { ok: false; code: "disabled" | "not_held" | "invalid" | "stripe_error" }
  | { ok: false; code: "needs_po"; reasons: string[] };

export type ResultadoDinero =
  | { tipo: "cobrado"; centavos: number; duplicado?: true }
  | { tipo: "liberado"; centavos: number; duplicado?: true }
  | { tipo: "manual"; accion: "cobrar" | "liberar" }
  | { tipo: "error"; accion: "cobrar" | "liberar"; motivo: string }
  /** REQ-11701: pieza del carrito (sin retención): lo que pasó, en una línea para el aviso al PO. */
  | { tipo: "pieza"; texto: string };

// REQ-11317, REQ-11318: el resultado de settleHold en palabras para el aviso al PO.
export function interpretarSettle(a: "capturar" | "liberar", r: Liquidacion): ResultadoDinero {
  const accion = a === "capturar" ? "cobrar" : "liberar";
  if (r.ok) {
    const tipo = r.result === "captured" ? "cobrado" : "liberado";
    return r.duplicate ? { tipo, centavos: r.centavos, duplicado: true } : { tipo, centavos: r.centavos };
  }
  const motivo = {
    stripe_error: a === "capturar" ? "Stripe rechazó la captura" : "Stripe rechazó la cancelación",
    not_held: "no hay retención vigente (ya se cobró, se liberó o venció)",
    disabled: "el cobro con retención (STRIPE_HOLD_ENABLED) está apagado",
    invalid: "la retención no tiene un cobro válido en Stripe",
    needs_po: `pide tu OK (${r.code === "needs_po" ? r.reasons.join(", ") : ""})`,
  }[r.code];
  return { tipo: "error", accion, motivo };
}

const PANEL = "/admin/solicitudes";

// REQ-11317, REQ-11318: la línea de dinero del aviso al PO (reemplaza «No se cobró ni se liberó nada»).
export function lineaDinero(d: ResultadoDinero, numero?: string): string {
  switch (d.tipo) {
    case "cobrado": return `Cobro automático (gate C): se cobraron ${formatMXN(d.centavos)} de lo retenido.${numero ? ` Número de confirmación: ${numero}.` : ""}${d.duplicado ? " (Ya estaba cobrado.)" : ""}`;
    case "liberado": return `Se liberó la retención de ${formatMXN(d.centavos)} en la tarjeta del cliente (gate D, sin cargo).${d.duplicado ? " (Ya estaba liberada.)" : ""}`;
    case "manual": return d.accion === "cobrar"
      ? `El proveedor confirmó, cobra desde el panel (${PANEL}). El cobro automático está apagado para este proveedor.`
      : `No se liberó nada: libera la retención desde el panel (${PANEL}) para que el cliente no espere.`;
    case "pieza": return d.texto; // REQ-11701
    // REQ-11658: settleHold reintenta 3 veces la captura (no la liberación).
    case "error": return `No se pudo ${d.accion}: ${d.motivo}. ${d.accion === "cobrar" ? "Se reintentó 3 veces" : "No se reintentó"}; hazlo desde el panel (${PANEL}).`;
  }
}

// REQ-11317, REQ-11318: asunto propio cuando se movió dinero o falló; null = el asunto normal del aviso.
export function asuntoDinero(r: Ref, d: ResultadoDinero, _numero?: string): string | null {
  if (d.tipo === "cobrado") return `Cobro automático ${r.folio}: ${r.proveedor} · ${formatMXN(d.centavos)}`;
  if (d.tipo === "liberado") return `Retención liberada ${r.folio}: ${r.proveedor} · ${formatMXN(d.centavos)}`;
  if (d.tipo === "error") return `Falló ${d.accion === "cobrar" ? "el cobro" : "la liberación"} automático${d.accion === "cobrar" ? "" : "a"} ${r.folio}: ${r.proveedor}`;
  return null;
}

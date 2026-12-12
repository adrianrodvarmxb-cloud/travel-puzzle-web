// I/O · REQ-11286: el PO fija (o quita) el recordatorio con fecha de un proveedor. Recibe sus dependencias por parámetro.
// Nada se envía: el día que vence, la revisión diaria deja el borrador en la bandeja y el PO lo aprueba.
import { validarRecordatorio } from "./lib/recordatorio";
import { fechaLocal } from "./lib/horario";
import type { RecordatoriosRepo } from "./recordatorio-repo";
import type { ProveedorFila } from "./repository";

export interface DepsFijar {
  proveedor: (id: string) => Promise<ProveedorFila | null>;
  recordatorios: Pick<RecordatoriosRepo, "fijar">;
  hoy: string;
}

export type ResultadoFijar = { ok: true; proveedorId: string; recordarEl: string | null; recordarMotivo: string } | { ok: false; error: string; status: 400 | 404 };

// REQ-11286
export async function fijarRecordatorio(proveedorId: string, entrada: { recordarEl: string | null; motivo?: string }, deps: DepsFijar): Promise<ResultadoFijar> {
  const v = validarRecordatorio({ ...entrada, hoy: fechaLocal(deps.hoy) }); // el día del PO (CDMX)
  if (!v.ok) return { ok: false, error: v.error, status: 400 };
  const p = await deps.proveedor(proveedorId);
  if (!p) return { ok: false, error: "Proveedor no encontrado", status: 404 };
  await deps.recordatorios.fijar(proveedorId, v.recordarEl, v.recordarMotivo, deps.hoy);
  return { ok: true, proveedorId, recordarEl: v.recordarEl, recordarMotivo: v.recordarMotivo };
}

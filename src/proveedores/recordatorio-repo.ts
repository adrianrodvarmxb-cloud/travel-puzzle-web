// I/O · REQ-11286, REQ-11287: el recordatorio con fecha (columnas de la migración 0042) y el hilo de un proveedor
// (ProveedorMensaje) para la matriz «ya respondido» y la regla A6. Recibe la base por parámetro. Repositorio aparte de
// `createProveedoresRepo` para no cambiar su forma (sus dobles en memoria siguen igual).
import type { Db } from "./repository";
import type { MensajeHilo } from "./lib/ya-respondido";

export interface RecordatoriosRepo {
  /** El hilo del proveedor, en orden de fecha (el texto guardado es el resumen de hasta 500 caracteres). */
  mensajesDe(proveedorId: string): Promise<MensajeHilo[]>;
  /** Fija o quita (null) el recordatorio con fecha. Exige la migración 0042 aplicada. */
  fijar(proveedorId: string, recordarEl: string | null, motivo: string, ahora: string): Promise<void>;
}

export function createRecordatoriosRepo(db: Db): RecordatoriosRepo {
  return {
    async mensajesDe(proveedorId) {
      const filas = await db.all<{ direccion: "entrada" | "salida"; fecha: string; resumen: string; tipo: string }>(
        `SELECT "direccion", "fecha", "resumen", "tipo" FROM "ProveedorMensaje" WHERE "proveedorId"=? ORDER BY "fecha"`, proveedorId);
      return filas.map((m) => ({ direccion: m.direccion, fecha: m.fecha, texto: m.resumen ?? "", tipo: m.tipo }));
    },
    async fijar(proveedorId, recordarEl, motivo, ahora) {
      await db.run(`UPDATE "Proveedor" SET "recordarEl"=?, "recordarMotivo"=?, "updatedAt"=? WHERE "id"=?`, recordarEl, motivo, ahora, proveedorId);
    },
  };
}

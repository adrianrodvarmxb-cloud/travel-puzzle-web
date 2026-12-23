// I/O · REQ-10684, REQ-10678: cambios de proveedores sin API y su bitácora en D1 (migrations/0062). Recibe la base por parámetro.
import type { Db } from "./repository";
import type { CambioPrevio, EstadoCambio } from "./lib/cambios-regla";

export interface FilaCambio extends CambioPrevio {
  numero: number; proveedorId: string; texto: string; netoAntes: number | null; desde: string | null; motivo: string;
  precios: string | null; autorizadoPor: string | null; avisoPendiente: string | null; origen: string; createdAt: string;
}
export type AccionCambio = "recibido" | "ignorado" | "autorizado" | "aplicado" | "revertido" | "detenido" | "ligado" | "descartado" | "correo";
export type CambioParcial = Partial<Pick<FilaCambio, "estado" | "motivo" | "tripId" | "optionId" | "precios" | "autorizadoPor" | "aplicadoEn" | "avisoPendiente">>;

const COLS = ["id", "numero", "proveedorId", "tipo", "producto", "texto", "concepto", "nombre", "netoAntes", "netoNuevo", "moneda", "desde", "estado", "motivo",
  "tripId", "optionId", "precios", "autorizadoPor", "aplicadoEn", "avisoPendiente", "origen", "createdAt"] as const;

export function createCambiosRepo(db: Db) {
  return {
    async existe(id: string): Promise<boolean> {
      return (await db.all(`SELECT 1 AS x FROM "ProveedorCambio" WHERE "id"=?`, id)).length > 0;
    },
    async crear(c: Omit<FilaCambio, "numero" | "avisoPendiente">, aviso: (f: FilaCambio) => string | null): Promise<FilaCambio> {
      const n = ((await db.all<{ n: number | null }>(`SELECT MAX("numero") AS n FROM "ProveedorCambio"`))[0]?.n ?? 0) + 1;
      const f: FilaCambio = { ...c, numero: n, avisoPendiente: null };
      f.avisoPendiente = aviso(f);
      await db.run(`INSERT INTO "ProveedorCambio" (${COLS.map((k) => `"${k}"`).join(",")},"updatedAt") VALUES (${COLS.map(() => "?").join(",")},?)`, ...COLS.map((k) => f[k] ?? null), f.createdAt);
      return f;
    },
    async delProveedor(proveedorId: string): Promise<FilaCambio[]> {
      return db.all<FilaCambio>(`SELECT * FROM "ProveedorCambio" WHERE "proveedorId"=?`, proveedorId);
    },
    async porEstado(estado: EstadoCambio): Promise<FilaCambio[]> {
      return db.all<FilaCambio>(`SELECT * FROM "ProveedorCambio" WHERE "estado"=? ORDER BY "numero"`, estado);
    },
    /** REQ-10670: lo que se ve en el panel: todo lo abierto y lo último aplicado, por si hay que revertir. */
    async paraPanel(): Promise<FilaCambio[]> {
      return db.all<FilaCambio>(`SELECT * FROM "ProveedorCambio" WHERE "estado" IN ('por_autorizar','propuesta','por_aplicar')
        OR "id" IN (SELECT "id" FROM "ProveedorCambio" WHERE "estado"='aplicado' ORDER BY "aplicadoEn" DESC LIMIT 20)
        ORDER BY CASE "estado" WHEN 'por_autorizar' THEN 0 WHEN 'propuesta' THEN 1 WHEN 'por_aplicar' THEN 2 ELSE 3 END, "numero" DESC LIMIT 200`);
    },
    /** REQ-10680: precios aplicados desde `desde` que aún no tienen borrador para el proveedor. */
    async sinCorreo(desde: string): Promise<FilaCambio[]> {
      return db.all<FilaCambio>(`SELECT * FROM "ProveedorCambio" c WHERE c."estado"='aplicado' AND c."tipo"='precio' AND c."aplicadoEn">=?
        AND NOT EXISTS (SELECT 1 FROM "ProveedorCambioBitacora" b WHERE b."cambioId"=c."id" AND b."accion"='correo') ORDER BY c."numero"`, desde);
    },
    async conAviso(): Promise<FilaCambio[]> {
      return db.all<FilaCambio>(`SELECT * FROM "ProveedorCambio" WHERE "avisoPendiente" IS NOT NULL ORDER BY "numero"`);
    },
    async porNumero(numero: number): Promise<FilaCambio | null> {
      return (await db.all<FilaCambio>(`SELECT * FROM "ProveedorCambio" WHERE "numero"=?`, numero))[0] ?? null;
    },
    async guardar(id: string, c: CambioParcial, ahora: string): Promise<void> {
      const campos = Object.keys(c) as (keyof CambioParcial)[];
      await db.run(`UPDATE "ProveedorCambio" SET ${campos.map((k) => `"${k}"=?`).join(", ")}, "updatedAt"=? WHERE "id"=?`, ...campos.map((k) => c[k] ?? null), ahora, id);
    },
    /** Una misma acción sobre el mismo cambio y fecha se anota una vez; «ignorado», una sola vez aunque la lista se repita. */
    async anotar(cambioId: string, accion: AccionCambio, quien: string, detalle: string, ahora: string): Promise<void> {
      await db.run(`INSERT OR IGNORE INTO "ProveedorCambioBitacora" ("id","cambioId","accion","quien","detalle","fecha") VALUES (?,?,?,?,?,?)`,
        accion === "ignorado" ? `${cambioId}|ignorado` : `${cambioId}|${accion}|${ahora}`, cambioId, accion, quien, detalle, ahora);
    },
  };
}
export type CambiosRepo = ReturnType<typeof createCambiosRepo>;

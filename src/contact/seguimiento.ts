/**
 * I/O · REQ-11690, REQ-11691, REQ-11692 (plan firmado por Adri el 20-12-2026; frente #1560). La tabla ContactoSeguimiento
 * (migración 0055), el único recordatorio de Mila a las 48 h y la marca de que la persona ya abrió el WhatsApp.
 * Recibe la base, el envío y el reloj por parámetro (DIP); las reglas viven en `lib/seguimiento.ts`.
 */
import { codigoValido, corteBorrado, corteRecordatorio, tocaRecordatorio, RECORDATORIO_MAX_DIAS, type FilaSeguimiento } from "./lib/seguimiento";
import { buildRecordatorioEmail, type LeadGuardado } from "./lib/recordatorio";
import { correoDeMila, type CorreoDeMila } from "./correo-mila";

export interface DbSeguimiento {
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  /** Devuelve cuántas filas cambió. */
  run(sql: string, ...params: unknown[]): Promise<number>;
}

export interface NuevoLead extends LeadGuardado { id: string; email: string; now: Date }
type Pendiente = FilaSeguimiento & LeadGuardado & { email: string };

const T = `"ContactoSeguimiento"`;

export function createSeguimientoRepo(db: DbSeguimiento) {
  return {
    // REQ-11690
    async guardar(l: NuevoLead): Promise<void> {
      await db.run(`INSERT INTO ${T} ("id","email","idioma","tipo","tema","createdAt") VALUES (?,?,?,?,?,?)`,
        l.id, l.email, l.idioma, l.tipo, l.tema, l.now.toISOString());
    },
    /** REQ-11692: true si el código existe (y no venció); la segunda llamada no cambia nada. */
    async marcarInicio(id: string, now: Date): Promise<boolean> {
      const ya = await db.all<{ id: string }>(`SELECT "id" FROM ${T} WHERE "id"=? AND "createdAt">=? LIMIT 1`, id, corteBorrado(now));
      if (!ya.length) return false;
      await db.run(`UPDATE ${T} SET "inicioAt"=? WHERE "id"=? AND "inicioAt" IS NULL`, now.toISOString(), id);
      return true;
    },
    // REQ-11691
    async pendientes(now: Date): Promise<Pendiente[]> {
      return db.all<Pendiente>(
        `SELECT "id","email","idioma","tipo","tema","createdAt","inicioAt","recordatorioAt" FROM ${T}
         WHERE "inicioAt" IS NULL AND "recordatorioAt" IS NULL AND "createdAt"<=? AND "createdAt">? ORDER BY "createdAt" LIMIT 50`, // REQ-12267: lo vencido no ocupa lugar
        corteRecordatorio(now), new Date(now.getTime() - RECORDATORIO_MAX_DIAS * 864e5).toISOString());
    },
    /** REQ-11691: aparta el recordatorio ANTES de mandarlo; si otra corrida lo apartó (o la persona ya escribió), false. */
    async apartarRecordatorio(id: string, now: Date): Promise<boolean> {
      return (await db.run(`UPDATE ${T} SET "recordatorioAt"=? WHERE "id"=? AND "recordatorioAt" IS NULL AND "inicioAt" IS NULL`, now.toISOString(), id)) === 1;
    },
    /** REQ-11697: la fila vigente (30 días) de un correo, la más reciente. */
    async leadPorCorreo(email: string, now: Date): Promise<(FilaSeguimiento & LeadGuardado & { email: string }) | null> {
      const r = await db.all<FilaSeguimiento & LeadGuardado & { email: string }>(
        `SELECT "id","email","idioma","tipo","tema","createdAt","inicioAt","recordatorioAt" FROM ${T} WHERE lower("email")=lower(?) AND "createdAt">=? ORDER BY "createdAt" DESC LIMIT 1`,
        String(email ?? "").trim(), corteBorrado(now));
      return r[0] ?? null;
    },
    /** REQ-11697: cuenta una respuesta de Mila de hoy; false si ya van TOPE (no se cuenta). */
    async contarRespuesta(id: string, dia: string, tope: number): Promise<boolean> {
      return (await db.run(
        `UPDATE ${T} SET "respuestas"=CASE WHEN "respuestasDia"=? THEN "respuestas"+1 ELSE 1 END, "respuestasDia"=? WHERE "id"=?
         AND (SELECT COALESCE(SUM("respuestas"),0) FROM ${T} WHERE "respuestasDia"=? AND lower("email")=(SELECT lower("email") FROM ${T} WHERE "id"=?))<?`, // REQ-12267: el tope es por correo, no por fila
        dia, dia, id, dia, id, tope)) === 1;
    },
    // REQ-11690
    async borrarViejos(now: Date): Promise<number> {
      return db.run(`DELETE FROM ${T} WHERE "createdAt"<?`, corteBorrado(now));
    },
  };
}
export type SeguimientoRepo = ReturnType<typeof createSeguimientoRepo>;

export interface RecordatorioDeps {
  enabled: boolean;
  repo: SeguimientoRepo;
  send: (mail: CorreoDeMila) => Promise<string>;
  now: () => Date;
  whatsapp?: string;
  logoUrl: string;
  log: (line: string) => void;
}

/** REQ-11691: corre cada hora. Un solo recordatorio por persona, aunque el envío falle (nunca dos). Luego borra lo de 30 días. */
// REQ-11691
export async function correrRecordatorios(d: RecordatorioDeps): Promise<{ enviados: number; fallidos: number; borrados: number } | { skipped: "apagado" }> {
  if (!d.enabled) return { skipped: "apagado" };
  const now = d.now();
  let enviados = 0;
  let fallidos = 0;
  for (const f of await d.repo.pendientes(now)) {
    if (!tocaRecordatorio(f, now)) continue;
    if (!(await d.repo.apartarRecordatorio(f.id, now))) continue;
    try {
      const e = buildRecordatorioEmail({ idioma: f.idioma, tipo: f.tipo, tema: f.tema }, { whatsapp: d.whatsapp, logoUrl: d.logoUrl, codigo: f.id });
      await d.send(correoDeMila(f.email, e, f.idioma));
      enviados++;
    } catch (e) {
      fallidos++;
      d.log(`[contacto] recordatorio no enviado (${f.id.slice(0, 6)}…): ${(e as Error).message}`);
    }
  }
  const borrados = await d.repo.borrarViejos(now);
  return { enviados, fallidos, borrados };
}

/** REQ-11692: Mila avisa que la persona abrió el WhatsApp con el código del botón. 404 sin decir por qué. */
// REQ-11692
export async function marcarInicioLead(d: { enabled: boolean; repo: Pick<SeguimientoRepo, "marcarInicio">; now: () => Date }, codigo: unknown): Promise<{ status: 200 | 404; body: { ok: true } | { error: "not_found" } }> {
  const c = codigoValido(codigo);
  if (!d.enabled || !c || !(await d.repo.marcarInicio(c, d.now()))) return { status: 404, body: { error: "not_found" } };
  return { status: 200, body: { ok: true } };
}

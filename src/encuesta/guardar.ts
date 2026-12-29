// I/O · REQ-11905: guarda una respuesta anónima. Recibe la base por parámetro (DIP).
import { ENCUESTA, type Envio } from "./lib/preguntas";

export interface DbEncuesta { run(sql: string, ...params: unknown[]): Promise<unknown> }

export async function guardarRespuesta(db: DbEncuesta, e: Envio, ahora: string): Promise<void> {
  await db.run(
    `INSERT OR IGNORE INTO "EncuestaRespuesta" ("id","encuesta","respuestas","origen","createdAt") VALUES (?,?,?,?,?)`,
    e.id, ENCUESTA, JSON.stringify(e.respuestas), e.origen, ahora);
}

// I/O · INC-039 (REQ-11470, REQ-11471, REQ-11472): todo envío del buzón de Mila pasa por aquí. Recibe la base y el envío
// por parámetro. Revisa si Mila ya se presentó con cada destinatario de fuera (tabla "MilaContacto", migración 0048),
// arma el correo final con prepararCorreoMila y, ya enviado, anota a quién se presentó. Sin la tabla, se presenta (es
// preferible repetir la presentación a escribirle a alguien sin decir quién es).
import { externos, prepararCorreoMila, type EntradaMila } from "./lib/correo-mila";

export interface BaseContactos {
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<void>;
}

/** REQ-11471: correos (en minúsculas) a los que Mila ya se presentó. */
export async function yaPresentados(db: BaseContactos | null, correos: string[]): Promise<Set<string>> {
  if (!db || !correos.length) return new Set();
  try {
    const filas = await db.all<{ correo: string }>(`SELECT "correo" FROM "MilaContacto" WHERE "correo" IN (${correos.map(() => "?").join(",")})`, ...correos);
    return new Set(filas.map((f) => f.correo.toLowerCase()));
  } catch (e) {
    console.error("[mila-envio] sin MilaContacto:", (e as Error).message);
    return new Set();
  }
}

// REQ-11470, REQ-11471, REQ-11472
export async function enviarComoMila<T extends EntradaMila, R>(c: T, d: { db: BaseContactos | null; enviar: (c: T & { cc: string[]; text: string }) => Promise<R>; ahora: string; idioma?: "es" | "en" }): Promise<R> {
  const fuera = externos(c.to);
  const ya = await yaPresentados(d.db, fuera);
  const p = prepararCorreoMila(c, { presentar: fuera.some((x) => !ya.has(x)), idioma: d.idioma });
  if (!p.ok) throw new Error(`[INC-039] El correo de Mila no sale: ${p.motivo}`);
  const r = await d.enviar(p.correo);
  if (d.db) for (const x of fuera.filter((y) => !ya.has(y))) {
    await d.db.run(`INSERT OR IGNORE INTO "MilaContacto" ("correo","presentadaEn") VALUES (?,?)`, x, d.ahora).catch((e: Error) => console.error("[mila-envio] no se anotó la presentación:", e.message));
  }
  return r;
}

interface D1Min { prepare(sql: string): { bind(...v: unknown[]): { all<T>(): Promise<{ results: T[] }>; run(): Promise<unknown> } } }
/** INC-039: la misma base desde un binding de D1 (las rutas del agente usan D1 directo). */
export const baseDeD1 = (d1: D1Min | null): BaseContactos | null => d1 && ({
  all: async <T,>(sql: string, ...v: unknown[]) => (await d1.prepare(sql).bind(...v).all<T>()).results,
  run: async (sql: string, ...v: unknown[]) => { await d1.prepare(sql).bind(...v).run(); },
});

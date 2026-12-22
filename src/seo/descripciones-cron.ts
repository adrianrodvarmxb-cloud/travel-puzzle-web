/**
 * REQ-11519: una corrida del cron de descriptions propias (worker.ts la llama cada 3 minutos → /api/cron/descripciones).
 * Toma los tours activos sin description propia, primero los más reseñados; por cada uno lee sus datos y reseñas, pide
 * a la IA los 6 idiomas en una llamada y guarda los que pasan las reglas (lib/descripcion-propia.ts). Si el español no
 * pasa, guarda la marca vacía para no gastar IA en ese tour en cada corrida (la ficha sigue con la de siempre).
 * Dependencias por parámetro (D1, Workers AI, reloj). Tope por corrida: MAX_TOURS llamadas y PLAZO_MS.
 */
import { descripcionesValidas, marcaRechazo, promptCorreccion, fuenteDeFila, huellaDescripcion, IDIOMAS_DESCRIPCION, MARCA_SIN_PROPIA, promptDescripcion, type IdiomaDescripcion, type ResenaFuente } from "./lib/descripcion-propia";

export const MAX_TOURS = 3;
export const PLAZO_MS = 90_000;

export interface CronDescripcionesDeps {
  encendido: boolean;
  reloj(): number;
  ahora(): string;
  tablaExiste(): Promise<boolean>;
  pendientes(limit: number): Promise<string[]>;
  fuente(tourId: string): Promise<Record<string, unknown> | null>;
  resenas(externalId: number): Promise<ResenaFuente[]>;
  ai(messages: { role: string; content: string }[]): Promise<string>;
  guardar(tourId: string, lang: IdiomaDescripcion, text: string, srcHash: string, updatedAt: string): Promise<void>;
}

export interface ReporteDescripciones { ok: boolean; skipped?: boolean; guardados: { tourId: string; idiomas: string[] }[]; sinPropia: { tourId: string; motivo: string }[]; errores: string[] }

// REQ-11519
export async function correrDescripciones(d: CronDescripcionesDeps): Promise<ReporteDescripciones> {
  const rep: ReporteDescripciones = { ok: true, guardados: [], sinPropia: [], errores: [] };
  if (!d.encendido) return { ...rep, skipped: true };
  if (!(await d.tablaExiste())) return { ...rep, skipped: true, errores: ["falta la migración 0050 (TourDescripcionPropia)"] };
  const limite = d.reloj() + PLAZO_MS;
  for (const tourId of await d.pendientes(MAX_TOURS)) {
    if (d.reloj() >= limite) break;
    try {
      const row = await d.fuente(tourId);
      // REQ-11519: las reseñas guardadas solo son de FREETOUR (Review.tourExternalId no lleva proveedor).
      const resenas = row && String(row.proveedor) === "freetour" && row.externalId != null ? await d.resenas(Number(row.externalId)) : [];
      const f = row ? fuenteDeFila(row, resenas) : null;
      if (!f) {
        await d.guardar(tourId, "es", MARCA_SIN_PROPIA, "sin-datos", d.ahora());
        rep.sinPropia.push({ tourId, motivo: "sin título en español" });
        continue;
      }
      const huella = huellaDescripcion(f);
      const primera = await d.ai(promptDescripcion(f));
      let { validas, rechazos } = descripcionesValidas(primera, f);
      // REQ-11590: si el español no pasa, una sola corrección con los motivos (las reglas no cambian).
      if (!validas.es) ({ validas, rechazos } = descripcionesValidas(await d.ai(promptCorreccion(f, primera, rechazos)), f));
      if (!validas.es) {
        await d.guardar(tourId, "es", MARCA_SIN_PROPIA, marcaRechazo(rechazos.join(" | ")), d.ahora());
        rep.sinPropia.push({ tourId, motivo: rechazos.join(" | ") });
        continue;
      }
      const idiomas: string[] = [];
      for (const l of IDIOMAS_DESCRIPCION) {
        const t = validas[l];
        if (!t) continue;
        await d.guardar(tourId, l, t, huella, d.ahora());
        idiomas.push(l);
      }
      rep.guardados.push({ tourId, idiomas });
      if (rechazos.length) rep.errores.push(`tour ${tourId}: ${rechazos.join(" | ")}`);
    } catch (e) {
      rep.errores.push(`tour ${tourId}: ${(e as Error)?.message ?? String(e)}`);
      rep.ok = false;
    }
  }
  return rep;
}

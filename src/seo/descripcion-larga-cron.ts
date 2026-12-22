/**
 * REQ-11702 (ola 1 de REQ-11688): una corrida del cron de descripciones largas (worker.ts la llama en los minutos 3, 6,
 * 9… → /api/cron/descripciones-largas). Toma tours de FREETOUR sin descripción larga, primero los más reseñados; si el
 * proveedor tiene permiso escrito y hay reseñas con texto suficientes, pide a la IA los 6 idiomas y guarda los que pasan
 * las reglas (lib/descripcion-larga.ts). Si no, guarda la marca vacía para no volver a gastar IA en ese tour y la ficha
 * sigue con la descripción del proveedor. Dependencias por parámetro (D1, Workers AI, reloj).
 */
import { fuenteDeFila, IDIOMAS_DESCRIPCION, type IdiomaDescripcion, type ResenaFuente } from "./lib/descripcion-propia";
import { huellaLarga, largasValidas, listaParaLarga, MARCA_SIN_LARGA, promptLarga } from "./lib/descripcion-larga";
import { puedeUsarResenas } from "@/proveedores/lib/fuentes-resenas";

/** Ola 1: 2 tours por corrida (respuesta 6 idiomas × 2-4 párrafos); se mide el costo con 50 tours antes de seguir. */
export const MAX_TOURS_LARGA = 2;
export const PLAZO_MS_LARGA = 90_000;

export interface CronLargasDeps {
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

export interface ReporteLargas { ok: boolean; skipped?: boolean; llamadasIA: number; guardados: { tourId: string; idiomas: string[] }[]; sinLarga: { tourId: string; motivo: string }[]; errores: string[] }

// REQ-11702
export async function correrLargas(d: CronLargasDeps): Promise<ReporteLargas> {
  const rep: ReporteLargas = { ok: true, llamadasIA: 0, guardados: [], sinLarga: [], errores: [] };
  if (!d.encendido) return { ...rep, skipped: true };
  if (!(await d.tablaExiste())) return { ...rep, skipped: true, errores: ["falta la migración de TourDescripcionLarga"] };
  const limite = d.reloj() + PLAZO_MS_LARGA;
  const sinLarga = async (tourId: string, huella: string, motivo: string) => {
    await d.guardar(tourId, "es", MARCA_SIN_LARGA, huella, d.ahora());
    rep.sinLarga.push({ tourId, motivo });
  };
  for (const tourId of await d.pendientes(MAX_TOURS_LARGA)) {
    if (d.reloj() >= limite) break;
    try {
      const row = await d.fuente(tourId);
      const proveedor = String(row?.proveedor ?? "");
      // REQ-11702: sin permiso escrito del proveedor, sus reseñas no se leen.
      const resenas = row && puedeUsarResenas(proveedor) && row.externalId != null ? await d.resenas(Number(row.externalId)) : [];
      const f = row ? fuenteDeFila(row, resenas) : null;
      if (!f) { await sinLarga(tourId, "sin-datos", "sin título en español"); continue; }
      const huella = huellaLarga(f);
      const lista = listaParaLarga(f);
      if (!lista.ok) { await sinLarga(tourId, huella, lista.motivo); continue; }
      rep.llamadasIA++;
      const { validas, rechazos } = largasValidas(await d.ai(promptLarga(f)), f);
      if (!validas.es) { await sinLarga(tourId, huella, rechazos.join(" | ")); continue; }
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

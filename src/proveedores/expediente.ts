// I/O · REQ-11296: el «Archivo de proveedores» en R2 privado (prefijo proveedores/expedientes/). Mila lee el expediente
// antes de escribir y agrega una línea a la bitácora cada vez que toca a un proveedor. El almacén llega por parámetro
// (en producción, `expedientesR2()`); si falla, nada lanza: la revisión sigue como hoy y lo dice.
import {
  agregarABitacora, claveBitacora, claveExpediente, esExpediente, leerBitacora, parsearExpediente, slugValido,
  type EntradaBitacora, type Expediente,
} from "./lib/expediente";

/** Lo mínimo de un bucket: leer y escribir texto por clave. */
export interface AlmacenTexto {
  leer(clave: string): Promise<string | null>;
  escribir(clave: string, cuerpo: string): Promise<void>;
}

export interface Expedientes {
  /** El expediente parseado, `null` si no está en R2 y `"error"` si R2 no respondió. */
  expediente(slug: string): Promise<Expediente | null | "error">;
  /** La bitácora de Mila (entradas desde `desde`, si viene); `[]` si no hay o si falla. */
  bitacora(slug: string, desde?: string): Promise<EntradaBitacora[]>;
  /** Agrega una entrada a la bitácora. Nunca lanza; devuelve si quedó escrita. */
  anotar(slug: string, e: EntradaBitacora): Promise<boolean>;
  /** Sube el .md vigente del Proyecto. Lanza si el slug o el texto no sirven (la ruta contesta 400). */
  subir(slug: string, md: string): Promise<void>;
}

// REQ-11296
export function createExpedientes(almacen: AlmacenTexto, log: (m: string) => void = console.log): Expedientes {
  const leerSeguro = async (clave: string) => almacen.leer(clave);
  return {
    async expediente(slug) {
      if (!slugValido(slug)) return null;
      try {
        const md = await leerSeguro(claveExpediente(slug));
        return md ? parsearExpediente(md) : null;
      } catch (e) { log(`[expedientes] no se leyó ${slug}: ${(e as Error).message}`); return "error"; }
    },
    async bitacora(slug, desde) {
      if (!slugValido(slug)) return [];
      try { return leerBitacora(await leerSeguro(claveBitacora(slug)), desde); }
      catch (e) { log(`[expedientes] no se leyó la bitácora de ${slug}: ${(e as Error).message}`); return []; }
    },
    async anotar(slug, e) {
      if (!slugValido(slug)) return false;
      try {
        const clave = claveBitacora(slug);
        await almacen.escribir(clave, agregarABitacora(await leerSeguro(clave), slug, e));
        return true;
      } catch (err) { log(`[expedientes] no se anotó en ${slug}: ${(err as Error).message}`); return false; }
    },
    async subir(slug, md) {
      if (!slugValido(slug)) throw new Error("slug inválido");
      if (!esExpediente(md)) throw new Error("no parece un expediente (falta el título # o las secciones ##)");
      await almacen.escribir(claveExpediente(slug), md);
    },
  };
}

/** REQ-11296: entrada de la bitácora para quien solo tiene `anotar` (DIP). */
export type Anotar = (slug: string, e: EntradaBitacora) => Promise<boolean>;

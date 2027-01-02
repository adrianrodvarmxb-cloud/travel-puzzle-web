/** I/O · REQ-12504: documentos en un R2 privado, una carpeta por correo. El bucket entra por parámetro. */
import { claveDe, leerClave, MAX_BYTES, MAX_DOCUMENTOS, prefijoDe, RAIZ, tipoDe, vencida, type Tipo } from "./lib/acceso";

export interface Bucket {
  put(key: string, value: Uint8Array): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
  delete(key: string): Promise<unknown>;
  list(o: { prefix: string; cursor?: string }): Promise<{ objects: { key: string; size: number }[]; truncated: boolean; cursor?: string }>;
}

export interface Documento { id: string; nombre: string; bytes: number; vence: string }

export function createDocumentos(b: Bucket) {
  async function todos(prefix: string) {
    const out: { key: string; size: number }[] = [];
    let cursor: string | undefined;
    do {
      const r = await b.list({ prefix, cursor });
      out.push(...r.objects);
      cursor = r.truncated ? r.cursor : undefined;
    } while (cursor);
    return out;
  }
  const claveDeId = async (email: string, id: string) => (await todos(await prefijoDe(email))).find((o) => leerClave(o.key)?.id === id)?.key;
  return {
    async listar(email: string): Promise<Documento[]> {
      return (await todos(await prefijoDe(email))).flatMap((o) => {
        const c = leerClave(o.key);
        return c ? [{ ...c, bytes: o.size }] : [];
      });
    },
    async subir(email: string, nombre: string, contenido: Uint8Array, vence: string): Promise<"ok" | "tipo" | "tamano" | "lleno"> {
      if (contenido.byteLength > MAX_BYTES) return "tamano";
      if (!tipoDe(contenido)) return "tipo";
      const prefijo = await prefijoDe(email);
      if ((await todos(prefijo)).length >= MAX_DOCUMENTOS) return "lleno";
      await b.put(claveDe(prefijo, vence, crypto.randomUUID(), nombre), contenido);
      return "ok";
    },
    async leer(email: string, id: string): Promise<{ nombre: string; tipo: Tipo; contenido: ArrayBuffer } | null> {
      const key = await claveDeId(email, id);
      const o = key ? await b.get(key) : null;
      if (!o) return null;
      const contenido = await o.arrayBuffer();
      const tipo = tipoDe(new Uint8Array(contenido));
      return tipo ? { nombre: leerClave(key!)!.nombre, tipo, contenido } : null;
    },
    async borrar(email: string, id: string): Promise<void> {
      const key = await claveDeId(email, id);
      if (key) await b.delete(key);
    },
    /** Borra lo que pasó su fecha de retención. */
    async limpiar(hoy: string): Promise<number> {
      const viejos = (await todos(RAIZ)).filter((o) => vencida(o.key, hoy));
      for (const o of viejos) await b.delete(o.key);
      return viejos.length;
    },
  };
}

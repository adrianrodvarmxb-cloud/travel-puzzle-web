/** I/O · REQ-3405: pide y revisa el código; la reserva, el almacén y el envío llegan por parámetro. */
import { VIGENCIA_SEG, folioBuscado, generarCodigo, verificarCodigo, type RegistroCodigo } from "./lib/codigo-acceso";

export interface CodigoDeps {
  buscar(ref: string): Promise<{ phone: string | null; manageToken: string } | null>;
  kv: { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl: number }): Promise<void> };
  enviar(telefono: string, codigo: string): Promise<void>;
  bytes(): Uint8Array;
  ahora(): number;
}

const MAX_ENVIOS_HORA = 3;

/** No devuelve nada a propósito: la respuesta es igual exista o no el folio. */
// REQ-3405
export async function pedirCodigo(texto: unknown, d: CodigoDeps): Promise<void> {
  const folio = folioBuscado(texto);
  if (!folio) return;
  const reserva = await d.buscar(folio);
  const telefono = reserva?.phone?.replace(/\D/g, "") ?? "";
  if (telefono.length < 10) return;
  // shortcut: KV es eventual; el tope por IP (limite-post.ts) cubre ráfagas. Pasar a D1 si hay ataques repartidos.
  const envios = Number(await d.kv.get(`codigo-envios:${folio}`)) || 0;
  if (envios >= MAX_ENVIOS_HORA) return;
  await d.kv.put(`codigo-envios:${folio}`, String(envios + 1), { expirationTtl: 3600 });
  const { codigo, registro } = await generarCodigo(folio, d.bytes(), d.ahora());
  await d.kv.put(`codigo:${folio}`, JSON.stringify(registro), { expirationTtl: VIGENCIA_SEG });
  await d.enviar(telefono, codigo).catch((e: unknown) => console.error("[codigo-reserva] no salió", (e as Error).message));
}

/** El token de la página de la reserva, o null. */
// REQ-3405
export async function entrarConCodigo(texto: unknown, intento: unknown, d: CodigoDeps): Promise<string | null> {
  const folio = folioBuscado(texto);
  if (!folio) return null;
  const guardado = await d.kv.get(`codigo:${folio}`);
  const r = await verificarCodigo(folio, guardado ? (JSON.parse(guardado) as RegistroCodigo) : null, intento, d.ahora());
  if (r.registro) await d.kv.put(`codigo:${folio}`, JSON.stringify(r.registro), { expirationTtl: VIGENCIA_SEG });
  return r.ok ? ((await d.buscar(folio))?.manageToken ?? null) : null;
}

/**
 * REQ-11702: lee la descripción larga de una ficha (una fila por llave primaria). Recibe la lectura por parámetro.
 * Bandera apagada, sin fila, marca vacía, tabla sin crear o D1 caído: null, y la ficha sigue con la del proveedor.
 */
import { descripcionGuardada } from "./lib/descripcion-propia";
import { SQL_LEER_LARGA } from "./lib/descripcion-larga";
import type { LeerFila } from "./descripcion-ficha";

// REQ-11702
export async function descripcionLarga(tourId: string, lang: string, leer: LeerFila, encendida: boolean): Promise<string | null> {
  if (!encendida || !tourId) return null;
  try {
    return descripcionGuardada(await leer(SQL_LEER_LARGA, tourId, lang));
  } catch {
    return null;
  }
}

/** Puro · REQ-12530: el viaje por ciudades (como el itinerario de Japón y Corea), la cuenta regresiva y la portada. */
import { HERO_CITIES } from "@/home/lib/hero";
import type { Dia } from "./view";

export interface Tramo { ciudad: string | null; desde: number; hasta: number; dias: Dia[] }

export const numero = (fecha: string, inicio: string) => Math.round((Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86_400_000) + 1;

// REQ-12530: un día sin ciudad conocida se queda en la del día anterior.
export function tramos(dias: Dia[], inicio: string): Tramo[] {
  const out: Tramo[] = [];
  for (const d of dias) {
    const ultimo = out.at(-1);
    const ciudad = d.piezas.find((p) => p.ciudad)?.ciudad ?? ultimo?.ciudad ?? null;
    const n = numero(d.fecha, inicio);
    if (ultimo && ultimo.ciudad === ciudad && n > ultimo.hasta) { ultimo.hasta = n; ultimo.dias.push(d); }
    else out.push({ ciudad, desde: n, hasta: n, dias: [d] });
  }
  return out;
}

// REQ-12530
export function faltan(dias: Dia[], al: string): number | null {
  const primero = dias.map((d) => d.fecha).sort()[0];
  return primero && primero > al ? numero(primero, al) - 1 : null;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, "-");

// REQ-12530: fotos propias del sitio; el nombre del archivo cubre el nombre en español («tokio»).
export function fotoDeCiudad(ciudad: string | null): string | null {
  if (!ciudad) return null;
  const c = norm(ciudad);
  return HERO_CITIES.find((h) => h.image.endsWith(`/${c}.webp`) || h.aliases.some((a) => norm(a) === c))?.image ?? null;
}

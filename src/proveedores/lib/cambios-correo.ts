// Puro · REQ-10680 (PO, 15-11-2026: «envía correo de aplicación con el detalle de cada cambio también al proveedor»).
// Solo recibe el cambio leído: no puede llevar margen ni precio final. Devuelve el correo; no lo envía (borrador y OK del PO).
import type { CambioPrecio } from "./cambios-lista";
import { armarCorreo, type Correo } from "./correo";

const T = {
  es: { asunto: "Tarifas actualizadas en Travel Puzzle", intro: "Hola, aplicamos estos cambios de tarifa tal como los leímos:", desde: "desde", cierre: "Si algo no coincide con lo que nos enviaron, respondan este correo y lo regresamos a la versión anterior." },
  en: { asunto: "Rates updated at Travel Puzzle", intro: "Hello, we have applied these rate changes as we read them:", desde: "from", cierre: "If anything does not match what you sent, please reply to this email and we will restore the previous version." },
};

// REQ-10680 · copia al PO y a Claudia (REQ-10681) la pone armarCorreo.
export function correoAplicacion(p: { para: string[]; idioma: "es" | "en"; cambios: CambioPrecio[] }): Correo | null {
  if (!p.cambios.length) return null;
  const t = T[p.idioma];
  const lineas = p.cambios.map((c) => `- ${c.producto}: ${c.neto.moneda} ${c.neto.monto}, ${t.desde} ${c.desde}`);
  return armarCorreo({ para: p.para, idioma: p.idioma, asunto: t.asunto, cuerpo: `${t.intro}\n\n${lineas.join("\n")}\n\n${t.cierre}` });
}

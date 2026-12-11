// Puro · REQ-11251 (PO, 11-12-2026: «debe emular lo que ya se hizo customizado a cada proveedor»): reglas del método de Adri
// para el seguimiento a proveedores, sacadas de Fantástica China, Extime, Exotic Escapes y Tangol
// (/mnt/project-files/seguimiento-metodo/, 11-12-2026). Sin red, sin base, sin reloj.
import { sinMontos } from "./preguntas-carga";

/** B9: el PO firma estos proveedores; los demás los firma Claudia. */
export const FIRMA_DEL_PO = ["exotic-escapes", "tangol", "freetour", "bemyguest"] as const;

const PIE = "Travel Puzzle es parte de GRUPO VARROD · SABERHOY ESPODER";
// PO (11-12-2026, tarjeta): su firma va «Sin teléfono»; la de Claudia conserva el suyo.
const ADRI = { nombre: "Adrián Rodvar", cargo: "Director Growth Marketing · Travel Puzzle México", tel: "" };
const CLAUDIA = { nombre: "Claudia Rodríguez", cargo: "Founder & CEO · Travel Puzzle México", tel: "+52 55 3649 0320" };

/** REQ-11251: la firma que corresponde al proveedor (como en los correos que ya se mandaron), en su idioma. */
export function firmaSeguimiento(proveedorId: string, idioma: string): string {
  const q = (FIRMA_DEL_PO as readonly string[]).includes(proveedorId) ? ADRI : CLAUDIA;
  return [idioma === "en" ? "Kind regards," : "Saludos cordiales,", "", q.nombre, q.cargo, q.tel ? `${q.tel} · travelpuzzle.com.mx` : "travelpuzzle.com.mx", "", PIE].join("\n");
}

// B3–B7 y la regla 1×1: lo que nunca lleva un seguimiento. Cada patrón con el motivo que ve Adri.
const PROHIBIDO: [RegExp, string][] = [
  [/DECISI[ÓO]N PENDIENTE/i, "tiene una decisión tuya pendiente"],
  [/\babogad[oa]s?\b|\bdictamen\b|\blawyer\b|\blegal opinion\b|\[ABOGADO|\[TRAVEL PUZZLE/i, "menciona al abogado o notas internas"],
  [/\bnetos?\b|\bnet rates?\b|\bcomisi[óo]n\b|\bcommission\b|\bmarkup\b/i, "menciona netos, comisión o markup"],
  [/versi[óo]n final|final version/i, "promete una «versión final» antes del cierre legal"],
  [/fecha l[íi]mite|\bdeadline\b/i, "pone fecha límite (solo si tú la decides)"],
];

/** REQ-11251: motivos por los que un borrador NO puede aprobarse por WhatsApp (vacío = puede). */
export function revisarSeguimiento(texto: string): string[] {
  const motivos = PROHIBIDO.filter(([re]) => re.test(texto)).map(([, m]) => m);
  if (!sinMontos(texto)) motivos.push("trae un monto, cuenta o dato fiscal");
  return motivos;
}

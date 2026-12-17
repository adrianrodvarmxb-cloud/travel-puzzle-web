// Puro · REQ-11251 (PO, 11-12-2026: «debe emular lo que ya se hizo customizado a cada proveedor»): reglas del método de Adri
// para el seguimiento a proveedores, sacadas de Fantástica China, Extime, Exotic Escapes y Tangol
// (/mnt/project-files/seguimiento-metodo/, 11-12-2026). Sin red, sin base, sin reloj.
import { sinMontos } from "./preguntas-carga";
import { firmaMila } from "../../notifications/lib/remitente-mila"; // INC-039

/** B9 (LEGACY desde INC-039): el PO firmaba estos proveedores y Claudia los demás. Oculto, reversible: ya no se usa. */
export const FIRMA_DEL_PO = ["exotic-escapes", "tangol", "freetour", "bemyguest"] as const;

export const PIE = "Travel Puzzle es parte de GRUPO VARROD · SABERHOY ESPODER";
// PO (11-12-2026, tarjeta): su firma va «Sin teléfono»; la de Claudia conserva el suyo.
export const LEGACY_FIRMAS_PERSONAS = true; // INC-039: las firmas de Adri y Claudia ya no salen en correos de Mila
export const ADRI = { nombre: "Adrián Rodvar", cargo: "Director Growth Marketing · Travel Puzzle México", tel: "" };
export const CLAUDIA = { nombre: "Claudia Rodríguez", cargo: "Founder & CEO · Travel Puzzle México", tel: "+52 55 3649 0320" };

/** REQ-11251 → REEMPLAZADO por REQ-11470 (INC-039, PO 16-12-2026): Mila firma SIEMPRE como ella, para todo proveedor. */
export function firmaSeguimiento(_proveedorId: string, idioma: string): string {
  return firmaMila(idioma); // REQ-11470
}

/** LEGACY (REQ-11251): la firma de Adri o Claudia según el proveedor. Oculta: no se llama en ningún envío. */
export function legacyFirmaPersona(proveedorId: string, idioma: string): string {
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

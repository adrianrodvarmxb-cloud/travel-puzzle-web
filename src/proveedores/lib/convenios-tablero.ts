// REQ-11478: tablero de convenios del agente «Convenios» (lógica pura, sin I/O).
import { responsableDe } from "./responsables";

export const ETAPAS = [
  "sin_acuerdo", "borrador_nuestro", "enviado", "observaciones", "decisiones_po",
  "con_abogado", "version_acordada", "firma_digital", "firmado",
] as const;
export const QUIEN = ["claude", "po", "proveedor", "abogado", "nadie_aun"] as const;

export type Etapa = (typeof ETAPAS)[number];
export type Quien = (typeof QUIEN)[number];
export type Decision = { pregunta: string; opciones: string[] };
export type FilaConvenio = {
  slug: string;
  proveedor: string;
  etapa: Etapa;
  version: string;
  siguiente: string;
  quien: Quien;
  /** Cuándo toca el siguiente paso (AAAA-MM-DD, día de CDMX). Obligatoria mientras alguien lo tenga. */
  fecha?: string;
  puntosSinPropuesta: number;
  novedad?: string;
  decision?: Decision;
};

// REQ-11478
export function validarTablero(filas: FilaConvenio[]): { errores: string[] } {
  const errores: string[] = [];
  const vistos = new Set<string>();
  for (const f of filas) {
    if (vistos.has(f.slug)) errores.push(`${f.slug}: repetido`);
    vistos.add(f.slug);
    if (!ETAPAS.includes(f.etapa)) errores.push(`${f.slug}: etapa «${f.etapa}» no existe`);
    if (!QUIEN.includes(f.quien)) errores.push(`${f.slug}: quien «${f.quien}» no existe`);
    if (f.fecha ? !/^\d{4}-\d{2}-\d{2}$/.test(f.fecha) || Number.isNaN(Date.parse(f.fecha)) : f.quien !== "nadie_aun") errores.push(`${f.slug}: falta la fecha del siguiente paso`);
    if (!Number.isInteger(f.puntosSinPropuesta) || f.puntosSinPropuesta < 0) errores.push(`${f.slug}: puntosSinPropuesta inválido`);
    if ((f.etapa === "version_acordada" || f.etapa === "firma_digital") && f.puntosSinPropuesta > 0)
      errores.push(`${f.slug}: no puede pasar a ${f.etapa} con puntos abiertos (${f.puntosSinPropuesta})`);
    if (f.decision && (f.decision.opciones.length < 2 || f.decision.opciones.length > 4))
      errores.push(`${f.slug}: la decisión debe traer de 2 a 4 opciones`);
  }
  return { errores };
}

// REQ-11478: boletines, promociones y felicitaciones no se resumen; solo se cuentan.
const BOLETIN = /^\[gmail\]|view this email in your browser|mailchi\.mp|unsubscribe|darse de baja|newsletter/i;
export function esBoletin(m: { asunto: string; resumen: string }): boolean {
  return BOLETIN.test(m.resumen) || BOLETIN.test(m.asunto);
}

const LETRAS = ["A", "B", "C", "D"];

// REQ-11478: bloque por proveedor para el resumen de las 8:00 (formato firmado en el ejemplo del 17-12).
export function bloquesParaResumen(filas: FilaConvenio[], boletines: number): { texto: string; decisiones: number } {
  const partes: string[] = [];
  let decisiones = 0;
  for (const f of filas) {
    if (!f.novedad && !f.decision) continue;
    const ls = [`*${f.proveedor}*: ${f.novedad ?? f.siguiente}`];
    if (f.decision) {
      decisiones++;
      ls.push(`❓ ${f.decision.pregunta}`, ...f.decision.opciones.map((o, i) => `  ${LETRAS[i]}) ${o}`));
    } else ls.push("→ No necesitas decidir nada.");
    ls.push(`Responsable: ${responsableDe("proveedores")}`); // REQ-10677
    partes.push(ls.join("\n"));
  }
  if (boletines > 0) partes.push(`_También llegaron ${boletines} boletines y felicitaciones. Sin nada que hacer._`);
  return { texto: partes.join("\n\n"), decisiones };
}

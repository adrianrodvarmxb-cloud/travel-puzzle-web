// REQ-3530: ningún requisito de tipo CÓDIGO puede quedar CUMPLIDO sin una prueba que cite su folio
// (punto 4 del protocolo de trazabilidad de CLAUDE.md: «Prohibido marcar CUMPLIDO sin test verde»).
// Lo que no se puede probar con una prueba unitaria (una tarea programada, una corrida en producción,
// un deploy) lo declara en su estado con `sin prueba unitaria:` y la evidencia que sí tiene.
// Lógica pura: recibe texto y devuelve folios; no hace I/O.

export type FilaRequisito = {
  id: string;
  tipo: string;
  estado: string;
};

/** Marca explícita para el requisito de código cuya evidencia no es una prueba unitaria. */
export const EVIDENCIA_DECLARADA = "sin prueba unitaria:";

const TIPOS = ["CÓDIGO", "BANDERA", "DEFINICIÓN", "VALIDACIÓN", "TAREA-PO", "DATOS", "PLAN", "PRUEBA"];

/** Parte una fila de la tabla de `docs/requisitos.md` en celdas, sin los pipes de los extremos. REQ-11122: `\|` no parte. */
export function celdas(linea: string): string[] {
  return linea.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim());
}

/**
 * REQ-11122: folios cuya fila tiene más celdas que el encabezado de su tabla (una barra sin escapar o un «||»
 * de más). Con una celda de más, el estado que leen los guardianes y el inventario es otra celda.
 */
export function filasConCeldasDeMas(markdown: string): string[] {
  const lineas = markdown.split("\n");
  const malas: string[] = [];
  let columnas = 0;
  lineas.forEach((l, i) => {
    if (/^\|\s*:?-{3,}/.test(lineas[i + 1] ?? "") && l.startsWith("|")) columnas = celdas(l).length;
    else if (/^\| REQ-\d+ /.test(l) && columnas > 0 && celdas(l).length > columnas) malas.push(celdas(l)[0]);
  });
  return malas;
}

/** REQ-3530: lee las filas `| REQ-### | … |`. El tipo es la celda que lo nombra; el estado, la última. */
export function filasDeRequisitos(markdown: string): FilaRequisito[] {
  return markdown
    .split("\n")
    .filter((l) => /^\| REQ-\d+ /.test(l))
    .map((l) => {
      const c = celdas(l);
      return { id: c[0], tipo: TIPOS.find((t) => c.includes(t)) ?? "", estado: c[c.length - 1] };
    });
}

const ESTADO_VALIDO = /^\**(PENDIENTE|EN CURSO|CUMPLIDO|SIN VERIFICAR|NO CUMPLIDO|BLOQUEADO|REEMPLAZADO|CANCELADO)/;

// REQ-11949
export function filasSinEstadoValido(markdown: string): string[] {
  return filasDeRequisitos(markdown).filter((f) => !ESTADO_VALIDO.test(f.estado)).map((f) => f.id);
}

/** REQ-3530: los folios citados en el nombre de alguna prueba, p. ej. `it("REQ-014: …")`. */
export function foliosConPrueba(textoDePruebas: string): Set<string> {
  const folios = new Set<string>();
  for (const m of textoDePruebas.matchAll(/\b(?:it|test)\(\s*[`'"]\s*(REQ-\d+)/g)) folios.add(m[1]);
  return folios;
}

/** REQ-3530: folios de código marcados CUMPLIDO que no tienen prueba que los cite ni evidencia declarada. */
export function cumplidosSinEvidencia(filas: FilaRequisito[], conPrueba: Set<string>): string[] {
  return filas
    .filter((f) => f.tipo === "CÓDIGO")
    .filter((f) => f.estado.startsWith("CUMPLIDO"))
    .filter((f) => !conPrueba.has(f.id))
    .filter((f) => !f.estado.includes(EVIDENCIA_DECLARADA))
    .map((f) => f.id);
}

/** REQ-11008: marca de un CUMPLIDO que la revisión encontró sin hacer y espera la decisión del PO (regla: reclasificar uno por uno). */
export const REVISION_PO_PENDIENTE = "revisión con el PO pendiente";

/** REQ-11008: todos los folios que nombra un texto (código, pruebas o guiones de `src/`, `gateway/`, `tests/`). */
export function foliosMencionados(texto: string): Set<string> {
  return new Set(texto.match(/\bREQ-\d+\b/g) ?? []);
}

/**
 * REQ-11008: folios CUMPLIDO de cualquier tipo sin rastro en el código ni en las pruebas, sin evidencia declarada
 * y sin la marca de revisión pendiente con el PO. Complementa a `cumplidosSinEvidencia` (solo tipo CÓDIGO).
 */
export function cumplidosSinRastro(filas: FilaRequisito[], mencionados: Set<string>): string[] {
  return filas
    .filter((f) => f.estado.startsWith("CUMPLIDO"))
    .filter((f) => !mencionados.has(f.id))
    .filter((f) => !f.estado.includes(EVIDENCIA_DECLARADA))
    .filter((f) => !f.estado.includes(REVISION_PO_PENDIENTE))
    .map((f) => f.id);
}

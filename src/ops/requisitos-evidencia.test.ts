// REQ-3530: ningún REQ de tipo CÓDIGO queda CUMPLIDO sin prueba que cite su folio o evidencia declarada.
// npx vitest run src/ops/requisitos-evidencia.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  EVIDENCIA_DECLARADA,
  REVISION_PO_PENDIENTE,
  cumplidosSinEvidencia,
  cumplidosSinRastro,
  filasDeRequisitos,
  foliosConPrueba,
  foliosMencionados,
} from "./lib/requisitos-evidencia";

function archivosDePrueba(raiz: string, acc: string[] = []): string[] {
  for (const nombre of readdirSync(raiz)) {
    const ruta = join(raiz, nombre);
    if (statSync(ruta).isDirectory()) archivosDePrueba(ruta, acc);
    else if (/\.test\.(ts|tsx|js)$/.test(nombre)) acc.push(ruta);
  }
  return acc;
}

// REQ-11041: folios ficticios armados al correr, para que no ensucien el cruce `grep -r "REQ-"`.
const F = (n: number) => ["REQ", n].join("-");
const markdown = readFileSync("docs/requisitos.md", "utf8");
const textoDePruebas = ["src", "gateway"].flatMap((d) => archivosDePrueba(d)).map((f) => readFileSync(f, "utf8")).join("\n");

// REQ-11008: todo archivo de código o prueba de src/, gateway/ y tests/ (no solo los .test).
function archivosDeCodigo(raiz: string, acc: string[] = []): string[] {
  for (const nombre of readdirSync(raiz)) {
    const ruta = join(raiz, nombre);
    if (statSync(ruta).isDirectory()) archivosDeCodigo(ruta, acc);
    else if (/\.(ts|tsx|js|mjs|json|sql|yml)$/.test(nombre)) acc.push(ruta);
  }
  return acc;
}
const textoDeCodigo = ["src", "gateway", "tests"].flatMap((d) => archivosDeCodigo(d)).map((f) => readFileSync(f, "utf8")).join("\n");

describe("REQ-3530: evidencia obligatoria de los requisitos de código", () => {
  it("REQ-3530: un CUMPLIDO de código sin prueba sale en la lista; con prueba que lo cite, no", () => {
    const filas = filasDeRequisitos(
      `| ${F(900)} | CÓDIGO | algo | agente | — | CUMPLIDO |\n| ${F(901)} | CÓDIGO | algo | agente | — | CUMPLIDO |\n`,
    );
    expect(cumplidosSinEvidencia(filas, new Set([`${F(901)}`]))).toEqual([`${F(900)}`]);
  });

  it(`REQ-3530: «${EVIDENCIA_DECLARADA}» en el estado vale como evidencia cuando no hay prueba unitaria posible`, () => {
    const filas = filasDeRequisitos(
      `| ${F(902)} | CÓDIGO | tarea programada | agente | — | CUMPLIDO (sin prueba unitaria: corrida 43213277304 en verde) |\n`,
    );
    expect(cumplidosSinEvidencia(filas, new Set())).toEqual([]);
  });

  it("REQ-3530: EN CURSO, PENDIENTE, SIN VERIFICAR y los tipos que no son CÓDIGO quedan fuera de la guarda", () => {
    const filas = filasDeRequisitos(
      `| ${F(903)} | CÓDIGO | algo | agente | — | EN CURSO |\n` +
        `| ${F(904)} | CÓDIGO | algo | agente | — | PENDIENTE |\n` +
        `| ${F(905)} | CÓDIGO | algo | agente | — | SIN VERIFICAR (sin prueba que cite el folio) |\n` +
        `| ${F(906)} | DEFINICIÓN | algo | PO | — | CUMPLIDO |\n` +
        `| ${F(907)} | TAREA-PO | algo | PO | — | CUMPLIDO |\n`,
    );
    expect(cumplidosSinEvidencia(filas, new Set())).toEqual([]);
  });

  it("REQ-3530: reconoce el folio en nombres con comilla simple, doble y plantilla", () => {
    const folios = foliosConPrueba(
      `it("REQ-010: uno", () => {});\n` + `it('REQ-011: dos', () => {});\n` + "it(`REQ-012: ${f} tres`, () => {});\n" + `test("REQ-013: cuatro", () => {});\n`,
    );
    expect([...folios].sort()).toEqual(["REQ-010", "REQ-011", "REQ-012", "REQ-013"]);
  });

  it("REQ-3530: en este repo, ningún REQ de código está CUMPLIDO sin prueba que lo cite ni evidencia declarada", () => {
    expect(cumplidosSinEvidencia(filasDeRequisitos(markdown), foliosConPrueba(textoDePruebas))).toEqual([]);
  });
});

describe("REQ-11008: ningún CUMPLIDO, de cualquier tipo, sin rastro ni evidencia", () => {
  it("REQ-11008: un CUMPLIDO sin mención en código ni pruebas sale en la lista, sea del tipo que sea", () => {
    const filas = filasDeRequisitos(
      `| ${F(910)} | DEFINICIÓN | algo | PO | — | CUMPLIDO |\n` +
        `| ${F(911)} | BANDERA | algo | agente | — | CUMPLIDO |\n` +
        `| ${F(912)} | algo sin tipo | criterio | CUMPLIDO |\n` +
        `| ${F(913)} | VALIDACIÓN | algo | PO | — | CUMPLIDO |\n`,
    );
    expect(cumplidosSinRastro(filas, new Set([F(913)]))).toEqual([F(910), F(911), F(912)]);
  });

  it(`REQ-11008: «${EVIDENCIA_DECLARADA}» o «${REVISION_PO_PENDIENTE}» en el estado lo sacan de la lista; EN CURSO no cuenta`, () => {
    const filas = filasDeRequisitos(
      `| ${F(914)} | TAREA-PO | algo | PO | — | CUMPLIDO · ${EVIDENCIA_DECLARADA} correo del 3-12 |\n` +
        `| ${F(915)} | DEFINICIÓN | algo | PO | — | CUMPLIDO · ${REVISION_PO_PENDIENTE}; hoy no se cumple: falta X |\n` +
        `| ${F(916)} | DEFINICIÓN | algo | PO | — | EN CURSO |\n`,
    );
    expect(cumplidosSinRastro(filas, new Set())).toEqual([]);
  });

  it("REQ-11008: lee los folios de cualquier texto, no solo de nombres de prueba", () => {
    expect([...foliosMencionados(`// ${F(920)}\nconst x = "${F(921)}";`)].sort()).toEqual([F(920), F(921)]);
  });

  it("REQ-11008: en este repo, todo CUMPLIDO tiene rastro en src/, gateway/ o tests/, evidencia declarada o revisión pendiente con el PO", () => {
    expect(cumplidosSinRastro(filasDeRequisitos(markdown), foliosMencionados(textoDeCodigo))).toEqual([]);
  });
});

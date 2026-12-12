// REQ-11296: el expediente de proveedor (plantilla REQ-10690) parseado para el seguimiento de Mila, y su bitácora de solo
// agregar. Expediente de ejemplo INVENTADO (proveedor, personas y correos ficticios), sin datos reales.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  agregarABitacora, claveBitacora, claveExpediente, entradaBitacora, esExpediente, leerBitacora, parsearExpediente, slugValido, textoExpediente,
} from "./expediente";

// Expediente de ejemplo INVENTADO (tests/fixtures/proveedores/expediente-ejemplo.md).
const EJEMPLO = readFileSync("tests/fixtures/proveedores/expediente-ejemplo.md", "utf8");

describe("REQ-11296: parsear el expediente", () => {
  const e = parsearExpediente(EJEMPLO);
  it("REQ-11296: proveedor, secciones por número y última actualización del encabezado", () => {
    expect(e.proveedor).toBe("Viajes Ficticios del Sur");
    expect(e.secciones.map((s) => s.numero)).toEqual([1, 2, 3, 8, 10, 11, 12]);
    expect(e.ultimaActualizacion).toBe("10 dic 2026, 09:15 CDMX");
  });
  it("REQ-11296: idioma, contacto, saludo y copias", () => {
    expect(e.idioma).toBe("en");
    expect(e.contacto).toEqual({ nombre: "Laura Pérez Gómez", correo: "laura@ficticios.example" });
    expect(e.saludo).toBe("Dear Laura,");
    expect(e.copias).toEqual(["reservas@ficticios.example"]);
  });
  it("REQ-11296: lo que ya entregó el proveedor (no lo que mandamos nosotros)", () => {
    expect(e.entregado).toHaveLength(3);
    expect(e.entregado[0]).toContain("Acuerdo v2 recibido firmado");
    expect(e.entregado.join(" ")).toContain("mandó la póliza");
    expect(e.entregado.join(" ")).not.toContain("El PO envió");
  });
  it("REQ-11296: pendientes abiertos sin los cerrados, hechos ni cumplidos; un renglón con sangría sigue al anterior", () => {
    expect(e.pendientes).toEqual(["Tarifario 2027 por temporada (sin respuesta). Agente.", "Confirmar política de cancelación de grupos. Sigue abierto desde el 20 nov."]);
  });
  it("REQ-11296: la última entrada es la primera del historial (lo más nuevo arriba)", () => {
    expect(e.ultimaEntrada).toMatch(/^10 dic 2026 09:15 CDMX · sección 10/);
  });
  it("REQ-11296: sin idioma ni secciones no lanza; el saludo en español sale del contacto", () => {
    const x = parsearExpediente("# Expediente de proveedor — X\n\n## 2. Contactos\n\n- Ventas: Ana Ruiz, ana@x.example\n");
    expect(x.idioma).toBeUndefined();
    expect(x).toMatchObject({ proveedor: "X", saludo: "Hola, Ana:", pendientes: [], entregado: [], copias: [] });
    expect(parsearExpediente("").secciones).toEqual([]);
    expect(esExpediente("hola")).toBe(false);
    expect(esExpediente(EJEMPLO)).toBe(true);
  });
});

describe("REQ-11296: lo que se cita en «Lo que revisé»", () => {
  it("REQ-11296: pendientes abiertos, lo ya entregado, contacto, idioma y última entrada", () => {
    const t = textoExpediente(parsearExpediente(EJEMPLO));
    expect(t).toContain("• Expediente (actualizado 10 dic 2026, 09:15 CDMX):");
    expect(t).toContain("– Pendientes abiertos (2): Tarifario 2027 por temporada");
    expect(t).toContain("– Ya entregó o respondió (no se vuelve a pedir):");
    expect(t).toContain("– Contacto: Laura Pérez Gómez, laura@ficticios.example; copias: reservas@ficticios.example.");
    expect(t).toContain("– Idioma: inglés.");
    expect(t).toContain("– Última entrada: 10 dic 2026 09:15 CDMX");
  });
  it("REQ-11296: sin expediente en R2 o con R2 caído lo dice y sigue", () => {
    expect(textoExpediente(null)).toBe("• Expediente: no está en R2 todavía; seguí con lo del sistema.");
    expect(textoExpediente("error")).toBe("• Expediente: no pude leerlo en R2; seguí con lo del sistema.");
  });
  it("REQ-11296: cita lo último que anotó Mila en la bitácora", () => {
    const t = textoExpediente(parsearExpediente(EJEMPLO), [{ fecha: "2026-12-11T10:00:00Z", fuente: "B-ABC123", resumen: "Borrador creado" }]);
    expect(t).toContain("– Lo último que anotó Mila: 2026-12-11 · B-ABC123 · Borrador creado");
  });
});

describe("REQ-11296: bitácora de solo agregar", () => {
  it("REQ-11296: claves bajo proveedores/expedientes/ y slug seguro", () => {
    expect(claveExpediente("viajes-ficticios")).toBe("proveedores/expedientes/viajes-ficticios.md");
    expect(claveBitacora("viajes-ficticios")).toBe("proveedores/expedientes/viajes-ficticios.bitacora.md");
    for (const malo of ["", "../raw", "a/b", "Mayus", "-a", "a".repeat(70)]) expect(slugValido(malo), malo).toBe(false);
    expect(slugValido("exotic-escapes")).toBe(true);
  });
  it("REQ-11296: una línea «fecha · fuente · resumen», sin saltos ni separadores que rompan la lectura", () => {
    expect(entradaBitacora({ fecha: "2026-12-11T10:00:00Z", fuente: "<abc@mail>", resumen: "Correo recibido:\n«Re: alta · 2027»" }))
      .toBe("- 2026-12-11T10:00:00Z · abc@mail · Correo recibido: «Re: alta - 2027»");
  });
  it("REQ-11296: el resumen pasa por revisarSeguimiento/sinMontos: sin montos, cuentas, datos fiscales ni netos", () => {
    for (const r of ["Tarifa de USD 120 por persona", "Cuenta 1234567890 recibida", "Mandó su RFC", "Net rates 2027 recibidas", "Comisión del 15 %"]) {
      const l = entradaBitacora({ fecha: "2026-12-11", fuente: "m1", resumen: r });
      expect(l, r).toMatch(/· \(resumen omitido: /);
      expect(l).not.toMatch(/120|1234567890|RFC|Net rates|15 %/);
    }
  });
  it("REQ-11296: agregar nunca reescribe lo anterior; leer filtra por «desde»", () => {
    const uno = agregarABitacora(null, "x", { fecha: "2026-12-10T10:00:00Z", fuente: "m1", resumen: "Correo recibido" });
    const dos = agregarABitacora(uno, "x", { fecha: "2026-12-11T10:00:00Z", fuente: "B-AAAAAA", resumen: "Borrador creado" });
    expect(dos.startsWith(uno)).toBe(true);
    expect(dos).toContain("# Bitácora de Mila · x");
    expect(leerBitacora(dos)).toHaveLength(2);
    expect(leerBitacora(dos, "2026-12-11T00:00:00Z")).toEqual([{ fecha: "2026-12-11T10:00:00Z", fuente: "B-AAAAAA", resumen: "Borrador creado" }]);
    expect(leerBitacora(null)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { PASOS_CANDADO, revisarCandadoProveedor, separarCandado } from "./candado-proveedor";

const lleno = [
  "## Candado proveedor",
  "1. sí — hilo completo leído: 3 hilos, 21 mensajes, último 17-12 r123",
  "2. sí — expediente inca-world-expediente-2026-11-17.md al día: 21 correos con resumen y Message-ID en expediente y bitácora, adjuntos en la bóveda",
  "3. sí — legal/consulta-legal/docs/Inca_World_debida_diligencia.md",
  "4. no aplica — seguimiento sin versión de acuerdo ni anexo",
  "5. sí — idioma del hilo: español",
  "6. sí — De comercial@, firma de Mila, cc adrianrodvar@ y claulet@",
  "7. sí — responde su correo del 15-12 y nuestros pendientes (póliza)",
  "8. sí — antes-de-preguntar: nada que preguntar a Adri",
  ...Array.from({ length: 7 }, (_, i) => `${i + 9}. sí — evidencia del paso en la bitácora`),
].join("\n");

describe("REQ-11457 (hallazgo H-34, candado proveedor del PO 17-12): ningún correo a un proveedor sale sin los 15 pasos con evidencia", () => {
  it("REQ-11457: con los 15 pasos en «sí» (o el 4 en «no aplica» con motivo) no hay faltantes", () => {
    expect(PASOS_CANDADO).toHaveLength(15);
    expect(revisarCandadoProveedor(lleno, { llevaAcuerdo: false })).toEqual([]);
  });

  it("REQ-11457: sin la sección, o con un paso faltante, en «no» o sin evidencia, no sale", () => {
    expect(revisarCandadoProveedor(null, { llevaAcuerdo: false })).toHaveLength(15);
    const sin3 = lleno.replace(/^3\..*$/m, "");
    expect(revisarCandadoProveedor(sin3, { llevaAcuerdo: false }).join(" ")).toMatch(/3/);
    const no6 = lleno.replace(/^6\..*$/m, "6. no — salió de claulet@");
    expect(revisarCandadoProveedor(no6, { llevaAcuerdo: false }).join(" ")).toMatch(/6/);
    const vacio1 = lleno.replace(/^1\..*$/m, "1. sí —");
    expect(revisarCandadoProveedor(vacio1, { llevaAcuerdo: false }).join(" ")).toMatch(/1/);
  });

  it("REQ-11457: si el correo lleva una versión de acuerdo o anexo, la Consulta Legal (paso 4) es obligatoria desde la v1", () => {
    expect(revisarCandadoProveedor(lleno, { llevaAcuerdo: true }).join(" ")).toMatch(/4/);
    const con4 = lleno.replace(/^4\..*$/m, "4. sí — dictamen con 0 puntos abiertos y Word con control de cambios");
    expect(revisarCandadoProveedor(con4, { llevaAcuerdo: true })).toEqual([]);
  });

  it("REQ-11457: «no aplica» solo vale en el paso 4", () => {
    const na2 = lleno.replace(/^2\..*$/m, "2. no aplica — no hay expediente");
    expect(revisarCandadoProveedor(na2, { llevaAcuerdo: false }).join(" ")).toMatch(/2/);
  });

  it("REQ-11457: separa la sección del cuerpo para que nunca se envíe al proveedor", () => {
    const { cuerpo, candado } = separarCandado(`Hola César,\n\nTexto.\n\n${lleno}\n`);
    expect(cuerpo).toBe("Hola César,\n\nTexto.");
    expect(candado).toContain("8. sí");
    expect(separarCandado("Solo texto").candado).toBeNull();
  });

  it("REQ-11457: paso 2 exige que cada correo del hilo esté asentado (resumen con Message-ID en expediente y bitácora)", () => {
    const sinMid = lleno.replace(/^2\..*$/m, "2. sí — expediente inca-world-expediente-2026-11-17.md al día (17-12)");
    expect(revisarCandadoProveedor(sinMid, { llevaAcuerdo: false }).join(" ")).toMatch(/2\..*Message-ID/);
  });

  it("REQ-11457: el primer correo a un proveedor no sale sin el documento de exploración inicial de todo su historial (paso 1)", () => {
    const o = { llevaAcuerdo: false, primerCorreo: true };
    expect(revisarCandadoProveedor(lleno, o).join(" ")).toMatch(/1\..*exploración/);
    const conExp = lleno.replace(/^1\..*$/m, "1. sí — exploración inicial en agente-convenios/exploracion/inca-world.md (3 cuentas, 21 correos)");
    expect(revisarCandadoProveedor(conExp, o)).toEqual([]);
  });

  it("REQ-12227: el correo con solo los 8 primeros pasos ya no sale: faltan del 9 al 15", () => {
    const ocho = lleno.split("\n").slice(0, 9).join("\n");
    const faltantes = revisarCandadoProveedor(ocho, { llevaAcuerdo: false });
    expect(faltantes.map((f) => Number(f.split(".")[0]))).toEqual([9, 10, 11, 12, 13, 14, 15]);
  });

  it("REQ-11483: basta un paso sin evidencia para detener el correo, y dice cuál", () => {
    for (const paso of PASOS_CANDADO.map((_, i) => i + 1).filter((n) => n !== 4)) {
      const texto = lleno.replace(new RegExp(`^${paso}\\. sí — .*$`, "m"), `${paso}. sí`);
      const faltantes = revisarCandadoProveedor(texto, { llevaAcuerdo: false });
      expect(faltantes).toHaveLength(1);
      expect(faltantes[0]).toContain(String(paso));
    }
  });
});

import { describe, expect, it } from "vitest";
import { esc, leerConfirmo, paginaFormulario, paginaInvalida } from "./pagina";
import { folioDelToken, firmarToken } from "./token";

const resumen = { folio: "TP-SOL-1", viaje: "<script>x</script>", pedido: { fecha: "2027-03-10", hora: "09:00", personas: 3 }, corte: "2026-12-13 17:30 (Asia/Kolkata)" };

describe("página del proveedor (REQ-11264)", () => {
  it("REQ-11264: escapa lo que viene de la base y no se indexa", () => {
    const h = paginaFormulario({ idioma: "es", accion: "confirmar", resumen });
    expect(h).not.toContain("<script>x");
    expect(h).toContain(esc("<script>x</script>"));
    expect(h).toContain('name="robots" content="noindex,nofollow"');
    expect(paginaFormulario({ idioma: "en", accion: "rechazar", resumen })).toContain("No availability");
    expect(paginaInvalida("es", "usado")).toContain("ya se usó");
  });
  it("REQ-11264: «Confirmo» exige número, nombre, fecha y personas", () => {
    expect(leerConfirmo({ numero: "", nombre: "", fecha: "10/03", personas: "0" }, "es")).toEqual({ ok: false, errores: ["número de confirmación", "nombre", "fecha", "personas"] });
    expect(leerConfirmo({ numero: " EX-1 ", nombre: "Raj", fecha: "2027-03-10", personas: "3" }, "en")).toEqual({ ok: true, nota: "", precioSeMantiene: false /* REQ-11375 */,
      confirmacion: { numeroConfirmacion: "EX-1", confirmadoPor: "Raj", fecha: "2027-03-10", hora: null, personas: 3, puntoEncuentro: null } });
  });
  it("REQ-11264: folio del token para buscar la solicitud (sin verificar firma)", async () => {
    expect(folioDelToken(await firmarToken("s", { folio: "TP-SOL-1", accion: "confirmar", vence: 1, nonce: "n" }))).toBe("TP-SOL-1");
    expect(folioDelToken("basura")).toBeNull();
    expect(folioDelToken("")).toBeNull();
  });
});

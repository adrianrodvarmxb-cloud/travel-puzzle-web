import { describe, expect, it } from "vitest";
import { siguienteAccion } from "./seguimiento";
import { borradorPresentacion, COPIA_MILA } from "./borrador";

// REQ-1567
describe("REQ-1567: el primer correo lo manda el PO; lo que sigue lo hace Mila", () => {
  it("REQ-1567: un proveedor por contactar no recibe nada de Mila, por más días que pasen", () => {
    expect(siguienteAccion({ etapa: "por_contactar", recordatorios: 0 }, "2026-12-31")).toBeNull();
  });

  it("REQ-1567: el primer correo es del PO (firma de Adrián) con copia a comercial@", () => {
    const b = borradorPresentacion({ nombre: "Proveedor X", correos: ["ventas@proveedor.test"], idioma: "es", integracion: "desconocida", cobro: "travelpuzzle" })!;
    expect(b.cc).toContain(COPIA_MILA);
    expect(COPIA_MILA).toBe("comercial@travelpuzzle.com.mx");
    expect(b.cuerpo).toMatch(/Adrián Rodvar\nTravel Puzzle$/);
  });

  it("REQ-1567: ya contactado, el recordatorio lo decide Mila a los 5 días hábiles sin respuesta", () => {
    expect(siguienteAccion({ etapa: "contactado", ultimoNuestro: "2026-11-02", recordatorios: 0 }, "2026-11-09")).toBe("recordatorio");
  });
});

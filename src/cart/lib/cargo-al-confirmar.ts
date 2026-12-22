/** REQ-11701 (dictamen 21-12-2026, condiciones 3 y 4): cuándo se hace el cargo de una pieza autorizada. */
export interface EstadoCargo {
  autorizada: boolean;
  confirmado: boolean;
  correoEnviado: boolean;
  intentos: number;
  resultado?: "cobrado" | "rechazado" | "requiere_verificacion";
}
export type PasoCargo =
  | { kind: "esperar" }
  | { kind: "cobrar" }
  | { kind: "listo" }
  | { kind: "enlace_al_cliente" }
  | { kind: "no_cobrar"; motivo: "sin_autorizacion" | "correo_no_enviado" };

// REQ-11701
export function pasoDelCargo(e: EstadoCargo): PasoCargo {
  if (e.intentos > 0) return e.resultado === "cobrado" ? { kind: "listo" } : { kind: "enlace_al_cliente" }; // un solo intento
  if (!e.autorizada) return { kind: "no_cobrar", motivo: "sin_autorizacion" };
  if (!e.confirmado) return { kind: "esperar" };
  if (!e.correoEnviado) return { kind: "no_cobrar", motivo: "correo_no_enviado" };
  return { kind: "cobrar" };
}

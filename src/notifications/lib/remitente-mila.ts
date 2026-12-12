// Puro · REQ-11284 (PO, 11-12-2026: «cambia el correo predeterminado de Mila para que sea comercial… ¿cómo garantizamos que así sea?»).
// Fuente única del buzón de Mila. Todo correo que Mila escribe o envía (seguimiento a proveedores, avisos al PO,
// gestiones de reserva que ejecuta, solicitudes de reserva a proveedores) sale de aquí y las respuestas vuelven aquí.
// La firma (Adri o Claudia en los correos a proveedores, REQ-11251) no cambia: solo el remitente.
export const MILA_CORREO = "comercial@travelpuzzle.com.mx";
export const MILA_REMITENTE = `Mila · Travel Puzzle <${MILA_CORREO}>`;

/** Los archivos que envían correo en nombre de Mila. El guardián (remitente-mila.test.ts) exige que usen MILA_REMITENTE. */
export const ENVIOS_DE_MILA = [
  "src/proveedores/deps.ts",
  "src/agente/gestion-deps.ts",
] as const;

// REQ-11284: carpetas donde todo envío es de Mila (lo nuevo que se agregue ahí también queda vigilado).
export const CARPETAS_DE_MILA = ["src/proveedores", "src/reservas-proveedor"] as const;

// Puro · REQ-11284 (PO, 11-12-2026: «cambia el correo predeterminado de Mila para que sea comercial… ¿cómo garantizamos que así sea?»).
// Fuente única del buzón de Mila. Todo correo que Mila escribe o envía (seguimiento a proveedores, avisos al PO,
// gestiones de reserva que ejecuta, solicitudes de reserva a proveedores) sale de aquí y las respuestas vuelven aquí.
// INC-039 / REQ-11470 (PO, 16-12-2026): REEMPLAZA «la firma (Adri o Claudia, REQ-11251) no cambia»: Mila firma SIEMPRE como
// ella misma, con la misma composición que la firma de Adri y la de Claudia.
export const MILA_CORREO = "comercial@travelpuzzle.com.mx";
export const MILA_REMITENTE = `Mila · Travel Puzzle <${MILA_CORREO}>`;

// REQ-11470 (PO, 16-12-2026: «se debe presentar como Mila Sinclair-Moorhead […] su puesto es Comercial Travel Puzzle»).
export const MILA_NOMBRE = "Mila Sinclair-Moorhead";
// PO (16-12-2026 21:52 UTC): «Firma: "Mila Sinclair-Moorhead · Comercial, equipo de Travel Puzzle" y debajo, en letra
// pequeña, "Mensaje asistido por IA". Así está ok y cumple con todo». El aviso de IA va en la firma (no aparte).
export const MILA_PUESTO = "Comercial, equipo de Travel Puzzle";
export const MILA_PUESTO_EN = "Commercial, Travel Puzzle team";
export const MILA_AVISO_IA = "Mensaje asistido por IA";
export const MILA_AVISO_IA_EN = "AI-assisted message";
const PIE_GRUPO = "Travel Puzzle es parte de GRUPO VARROD · SABERHOY ESPODER";

/** REQ-11470: la firma de Mila, con la composición de la de Adri y Claudia (despedida, nombre, puesto, sitio, pie del grupo),
 *  más el aviso de IA debajo del sitio (en el HTML de Gmail va en letra pequeña). */
export function firmaMila(idioma?: string): string {
  const en = idioma === "en";
  return [en ? "Kind regards," : "Saludos cordiales,", "", MILA_NOMBRE, en ? MILA_PUESTO_EN : MILA_PUESTO, "travelpuzzle.com.mx", en ? MILA_AVISO_IA_EN : MILA_AVISO_IA, "", PIE_GRUPO].join("\n");
}

/** REQ-11472 (PO, 16-12-2026: «siempre nos debe copiar»): Adri y Claudia van en copia en todo correo de Mila. */
export const MILA_COPIAS = ["adrianrodvar@travelpuzzle.com.mx", "claulet@travelpuzzle.com.mx"] as const;

/** Los archivos que envían correo en nombre de Mila. El guardián (remitente-mila.test.ts) exige que usen MILA_REMITENTE. */
export const ENVIOS_DE_MILA = [
  "src/proveedores/deps.ts",
  "src/agente/gestion-deps.ts",
  "src/app/api/agente/puente/route.ts", // REQ-10864
  "src/contact/correo-mila.ts", // REQ-11689: acuse y recordatorio al viajero del formulario
] as const;

// REQ-11284: carpetas donde todo envío es de Mila (lo nuevo que se agregue ahí también queda vigilado).
export const CARPETAS_DE_MILA = ["src/proveedores", "src/reservas-proveedor"] as const;

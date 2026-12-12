// I/O · REQ-11302: lee el expediente del proveedor en R2 y revisa que los destinatarios sean canal autorizado para el
// proceso (convenio firmado o, mientras se firma, lo acordado en el hilo de correo). El almacén llega por parámetro.
import type { Expedientes } from "./expediente";
import { canalAutorizado, textoCanal, type ResultadoCanal } from "./lib/canales";
import type { Proceso } from "./lib/expediente";

export interface RevisionCanal { resultado: ResultadoCanal; texto: string }

/**
 * REQ-11302: punto único para cualquier correo a un proveedor. Nunca lanza: sin expedientes, sin expediente en R2 o con R2
 * caído, bloquea (regla conservadora del PO).
 *
 * Uso desde el hilo de reservas sin API (`src/reservas-proveedor`, PR #1117/#1129), antes de dejar o enviar la solicitud:
 *
 *   const { resultado, texto } = await revisarCanal(deps.expedientes, proveedorId, { proceso: "reservas", para: correo.to, cc: correo.cc });
 *   if (!resultado.ok) return detener(resultado.bloqueos);   // no sale; el aviso al PO lleva `texto`
 *   contexto += `\n${texto}`;                                 // «Lo que revisé» cita convenio vN firmado o hilo de correo y los T&C
 *
 * Para cancelaciones o cambios usa `proceso: "cambios"` (si sus T&C los dejan solo al portal o a la API, ningún correo pasa)
 * y para pagos `proceso: "pagos"`.
 */
export async function revisarCanal(
  expedientes: Pick<Expedientes, "expediente"> | undefined,
  proveedorId: string,
  c: { proceso: Proceso; para: readonly string[]; cc?: readonly string[] },
): Promise<RevisionCanal> {
  const expediente = expedientes ? await expedientes.expediente(proveedorId).catch(() => "error" as const) : null;
  const resultado = canalAutorizado({ expediente, ...c });
  return { resultado, texto: textoCanal(resultado, c.proceso, expediente) };
}
